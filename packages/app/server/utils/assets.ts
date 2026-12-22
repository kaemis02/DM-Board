import { createHash, randomUUID } from 'node:crypto'
import { basename, extname, join, relative, resolve, sep } from 'node:path'
import { mkdir, writeFile, access, readdir, rm } from 'node:fs/promises'
import { constants } from 'node:fs'
import sharp from 'sharp'
import type Database from 'better-sqlite3'
import { getUploadPath } from './paths'

export type AssetInput = { campaignId?: number | null, filename: string, mimeType: string, data: Buffer }
type AssetRow = { id: number, uuid: string, storage_key: string }
const imageTypes: Record<string, { mime: string, format: string }> = {
  '.png': { mime: 'image/png', format: 'png' },
  '.jpg': { mime: 'image/jpeg', format: 'jpeg' },
  '.jpeg': { mime: 'image/jpeg', format: 'jpeg' },
  '.gif': { mime: 'image/gif', format: 'gif' },
  '.webp': { mime: 'image/webp', format: 'webp' },
}

export function assetPath(key: string): string {
  const root = resolve(getUploadPath())
  const path = resolve(root, key)
  const rel = relative(root, path)
  if (!key || rel.startsWith(`..${sep}`) || rel === '..' || path === root || key.includes('\\') || key.includes(':')) {
    throw new Error('Invalid asset storage key')
  }
  return path
}

export function thumbnailKey(storageKey: string): string {
  return `thumbnails/${createHash('sha256').update(storageKey).digest('hex')}.webp`
}

/** Validate actual content before trusting client MIME or writing files. */
async function readValidatedAsset(input: AssetInput) {
  const extension = extname(input.filename).toLowerCase()
  if (!input.data.length || input.data.length > 500 * 1024 * 1024) throw new Error('Invalid asset size (maximum 500 MB)')
  if (extension === '.pdf') {
    if (!input.mimeType.startsWith('application/pdf') || input.data.subarray(0, 5).toString() !== '%PDF-') throw new Error('Invalid PDF content')
    return { mimeType: 'application/pdf', thumbnail: null }
  }
  const head = input.data.subarray(0, 16)
  const audioTypes: Record<string, { mimes: string[], valid: boolean }> = {
    '.mp3': { mimes: ['audio/mpeg', 'audio/mp3'], valid: head.subarray(0, 3).toString() === 'ID3' || (head[0] === 0xff && ((head[1] ?? 0) & 0xe0) === 0xe0) },
    '.wav': { mimes: ['audio/wav', 'audio/wave', 'audio/x-wav'], valid: head.subarray(0, 4).toString() === 'RIFF' && head.subarray(8, 12).toString() === 'WAVE' },
    '.ogg': { mimes: ['audio/ogg'], valid: head.subarray(0, 4).toString() === 'OggS' },
    '.m4a': { mimes: ['audio/m4a', 'audio/mp4', 'audio/x-m4a'], valid: head.subarray(4, 8).toString() === 'ftyp' },
    '.aac': { mimes: ['audio/aac'], valid: head[0] === 0xff && ((head[1] ?? 0) & 0xf6) === 0xf0 },
    '.flac': { mimes: ['audio/flac'], valid: head.subarray(0, 4).toString() === 'fLaC' },
    '.webm': { mimes: ['audio/webm'], valid: head.subarray(0, 4).toString('hex') === '1a45dfa3' },
  }
  const audio = audioTypes[extension]
  if (audio) {
    if (!audio.mimes.includes(input.mimeType) || !audio.valid) throw new Error('Invalid audio content')
    return { mimeType: audio.mimes[0]!, thumbnail: null }
  }
  const expected = imageTypes[extension]
  if (!expected || expected.mime !== input.mimeType) throw new Error('Unsupported asset type')
  const image = sharp(input.data, { limitInputPixels: 40_000_000 })
  const metadata = await image.metadata()
  if (metadata.format !== expected.format) throw new Error('Image content does not match extension')
  const thumbnail = await image.rotate().resize(320, 320, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 75 }).toBuffer()
  return { mimeType: expected.mime, thumbnail }
}

export async function validateAsset(input: AssetInput) {
  try {
    return await readValidatedAsset(input)
  }
  catch {
    const error = new Error('Invalid asset content, type or size') as Error & { statusCode: number }
    error.statusCode = 400
    throw error
  }
}

const pendingWrites = new WeakMap<Database.Database, Promise<void>>()

export async function storeAsset(db: Database.Database, input: AssetInput) {
  const previous = pendingWrites.get(db) ?? Promise.resolve()
  let release!: () => void
  const current = new Promise<void>((resolve) => {
    release = resolve
  })
  pendingWrites.set(db, current)
  await previous
  try {
    return await persistAsset(db, input)
  }
  finally {
    release()
    if (pendingWrites.get(db) === current) pendingWrites.delete(db)
  }
}

async function persistAsset(db: Database.Database, input: AssetInput) {
  const { mimeType, thumbnail } = await validateAsset(input)
  const sha256 = createHash('sha256').update(input.data).digest('hex')
  // Campaign-local deduplication avoids leaking ownership and deletion across campaigns.
  const existing = db.prepare('SELECT id, uuid, storage_key FROM assets WHERE sha256 = ? AND campaign_id IS ? AND deleted_at IS NULL').get(sha256, input.campaignId ?? null) as AssetRow | undefined
  const storageKey = existing?.storage_key ?? `${randomUUID()}${extname(input.filename).toLowerCase()}`
  const directory = getUploadPath()
  await mkdir(directory, { recursive: true })
  await writeFile(assetPath(storageKey), input.data)
  if (thumbnail) {
    await mkdir(join(directory, 'thumbnails'), { recursive: true })
    await writeFile(assetPath(thumbnailKey(storageKey)), thumbnail)
  }
  if (existing) return { ...existing, thumbnail_key: thumbnail ? thumbnailKey(storageKey) : null, deduplicated: true }
  try {
    const result = db.prepare(`INSERT INTO assets (campaign_id, storage_key, original_filename, mime_type, size_bytes, sha256)
      VALUES (?, ?, ?, ?, ?, ?)`).run(input.campaignId ?? null, storageKey, basename(input.filename), mimeType, input.data.length, sha256)
    const row = db.prepare('SELECT id, uuid, storage_key FROM assets WHERE id = ?').get(result.lastInsertRowid) as AssetRow
    return { ...row, thumbnail_key: thumbnail ? thumbnailKey(storageKey) : null, deduplicated: false }
  }
  catch (error) {
    await rm(assetPath(storageKey), { force: true })
    if (thumbnail) await rm(assetPath(thumbnailKey(storageKey)), { force: true })
    throw error
  }
}

export function isManagedAsset(db: Database.Database, storageKey: string): boolean {
  return !!db.prepare('SELECT 1 FROM assets WHERE storage_key = ?').get(storageKey)
}

/** Read-only inventory: trash and legacy references still protect their files. Never delete on scan. */
export async function inspectAssetStorage(db: Database.Database) {
  const referenced = new Set<string>()
  const add = (value: unknown) => {
    if (typeof value !== 'string' || !value || /^https?:\/\//i.test(value)) return
    const key = value.replace(/^\/api\/uploads\//, '').replace(/^\/uploads\//, '')
    try {
      assetPath(key)
      referenced.add(key)
    }
    catch { /* Invalid legacy paths are not traversed. */ }
  }
  const assets = db.prepare('SELECT storage_key, mime_type FROM assets').all() as Array<{ storage_key: string, mime_type: string }>
  for (const asset of assets) {
    add(asset.storage_key)
    if (asset.mime_type.startsWith('image/')) add(thumbnailKey(asset.storage_key))
  }
  const legacyColumns: Record<string, string[]> = {
    campaigns: ['image_url'], entities: ['image_url'], entity_images: ['image_url'],
    entity_documents: ['file_path'], session_images: ['image_url'], session_audio: ['audio_url'],
    campaign_maps: ['image_url'], music_tracks: ['file_path'],
  }
  for (const [table, columns] of Object.entries(legacyColumns)) {
    const actual = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>
    for (const column of columns.filter(column => actual.some(info => info.name === column))) {
      for (const row of db.prepare(`SELECT ${column} AS path FROM ${table}`).all() as Array<{ path: unknown }>) add(row.path)
    }
  }
  const inlineContent: string[] = []
  const contentColumns: Record<string, string[]> = {
    entities: ['description', 'metadata'], entity_documents: ['content'],
    sessions: ['notes', 'summary'], campaign_notes: ['content'], board_tiles: ['data_json'],
    campaign_preferences: ['value'],
  }
  for (const [table, columns] of Object.entries(contentColumns)) {
    for (const column of columns) {
      for (const row of db.prepare(`SELECT ${column} AS content FROM ${table}`).all() as Array<{ content: unknown }>) {
        if (typeof row.content === 'string') inlineContent.push(row.content)
      }
    }
  }
  const files = new Set<string>()
  async function walk(directory: string, prefix = '') {
    let entries
    try {
      entries = await readdir(directory, { withFileTypes: true })
    }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return
      throw error
    }
    for (const entry of entries) {
      const key = prefix ? `${prefix}/${entry.name}` : entry.name
      if (entry.isDirectory()) await walk(join(directory, entry.name), key)
      else if (entry.isFile()) files.add(key)
    }
  }
  await walk(getUploadPath())
  // Legacy Markdown/JSON can refer to uploads without an asset row.
  // Conservative detection protects those files and never deletes anything.
  for (const key of files) {
    if (inlineContent.some(content => content.includes(key))) referenced.add(key)
  }
  return {
    missing: [...referenced].filter(key => !files.has(key)).sort(),
    orphaned: [...files].filter(key => !referenced.has(key)).sort(),
  }
}

/** Compatibility helper: missing registered files, not unreferenced disk files. */
export async function findOrphanedAssetKeys(db: Database.Database) {
  const assets = db.prepare('SELECT storage_key FROM assets WHERE deleted_at IS NULL').all() as Array<{ storage_key: string }>
  const missing: string[] = []
  for (const asset of assets) {
    try {
      await access(assetPath(asset.storage_key), constants.F_OK)
    }
    catch { missing.push(asset.storage_key) }
  }
  return missing
}
