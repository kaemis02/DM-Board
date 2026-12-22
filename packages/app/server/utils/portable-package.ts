import { createHash } from 'node:crypto'
import { extname, join } from 'node:path'
import { lstat, readdir, readFile } from 'node:fs/promises'
import JSZip from 'jszip'
import { Open } from 'unzipper'
import type Database from 'better-sqlite3'
import { BASELINE_SCHEMA_VERSION } from './migrations'
import { getCurrentVersion } from './db'
import { getUploadPath } from './paths'
import { assetPath, validateAsset } from './assets'
import { snapshotCampaign, referencedUploadKeys } from './portable-snapshot'
import { PORTABLE_FORMAT_VERSION, PORTABLE_LIMITS, portableError, safeStorageKey, UUID_PATTERN, type PortableData, type PortableManifest } from './portable-schema'

export const sha256 = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')
const mimeTypes: Record<string, string> = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp',
  '.pdf': 'application/pdf', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg',
  '.m4a': 'audio/m4a', '.aac': 'audio/aac', '.flac': 'audio/flac', '.webm': 'audio/webm',
}

export async function createPortablePackage(db: Database.Database, campaignId: number): Promise<Buffer> {
  const schemaVersion = getCurrentVersion(db)
  // The baseline is the oldest schema with portable UUIDs. Live installations
  // continue to receive additive migrations, so rejecting every version newer
  // than the baseline made export unusable after a normal update.
  if (schemaVersion < BASELINE_SCHEMA_VERSION) throw portableError('Unsupported database schema')
  const snapshot = snapshotCampaign(db, campaignId)
  if (Object.values(snapshot.data.tables).reduce((sum, rows) => sum + rows.length, 0) > PORTABLE_LIMITS.rows) throw portableError('Too many portable records')
  const keys = referencedUploadKeys(snapshot.rows)
  const content = [...snapshot.rows.values()].flatMap(rows => [...rows].flatMap(row => Object.values(row).filter((value): value is string => typeof value === 'string')))
  // Legacy Markdown and JSON may refer to uploads without any asset metadata.
  async function walk(directory: string, prefix = '') {
    const entries = await readdir(directory, { withFileTypes: true })
    for (const entry of entries) {
      const key = prefix ? `${prefix}/${entry.name}` : entry.name
      if (entry.isDirectory() && entry.name !== 'thumbnails' && !entry.name.startsWith('.')) await walk(join(directory, entry.name), key)
      else if ((entry.isFile() || entry.isSymbolicLink()) && content.some(text => text.includes(key))) keys.add(key)
    }
  }
  try {
    await walk(getUploadPath())
  }
  catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error }
  for (const text of content) {
    for (const match of text.matchAll(/\/(?:api\/uploads|uploads)\/([a-zA-Z0-9_./-]+)/g)) keys.add(match[1]!)
  }
  const manifest: PortableManifest = {
    product: 'dungeon-master-eboard', formatVersion: PORTABLE_FORMAT_VERSION,
    schemaVersion, campaignUuid: snapshot.campaignUuid,
    createdAt: new Date().toISOString(), files: [],
  }
  const zip = new JSZip()
  const logical = Buffer.from(JSON.stringify(snapshot.data))
  if (logical.length > PORTABLE_LIMITS.jsonBytes) throw portableError('Campaign data exceeds portable package limit')
  let total = logical.length
  zip.file('data/campaign.json', logical, { createFolders: false })
  for (const key of [...keys].sort()) {
    if (!safeStorageKey(key)) throw portableError('Unsafe campaign file reference')
    const filename = assetPath(key)
    const info = await lstat(filename)
    if (!info.isFile() || info.isSymbolicLink() || info.size > PORTABLE_LIMITS.fileBytes) throw portableError('Unsupported or oversized campaign file')
    // Reject symlinks in parent directories as well as in the final component.
    let parent = getUploadPath()
    for (const part of key.split('/').slice(0, -1)) {
      parent = join(parent, part)
      if ((await lstat(parent)).isSymbolicLink()) throw portableError('Symlink upload references are not portable')
    }
    const bytes = await readFile(filename)
    const mimeType = mimeTypes[extname(key).toLowerCase()]
    if (!mimeType) throw portableError('Unsupported campaign file format')
    await validateAsset({ filename: key, mimeType, data: bytes })
    total += bytes.length
    if (total > PORTABLE_LIMITS.unpackedBytes || manifest.files.length + 2 >= PORTABLE_LIMITS.entries) throw portableError('Campaign exceeds portable package limit')
    const path = `uploads/${key}`
    manifest.files.push({ path, sizeBytes: bytes.length, sha256: sha256(bytes), mimeType })
    zip.file(path, bytes, { createFolders: false })
  }
  const manifestBytes = Buffer.from(JSON.stringify(manifest))
  if (total + manifestBytes.length > PORTABLE_LIMITS.unpackedBytes) throw portableError('Campaign exceeds portable package limit')
  zip.file('manifest.json', manifestBytes, { createFolders: false })
  const bytes = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 6 } })
  if (bytes.length > PORTABLE_LIMITS.archiveBytes) throw portableError('Portable archive exceeds size limit')
  return bytes
}

export async function readPortablePackage(bytes: Buffer): Promise<{ manifest: PortableManifest, data: PortableData, files: Map<string, Buffer> }> {
  try {
    return await parsePortablePackage(bytes)
  }
  catch (error) {
    if ((error as { statusCode?: number }).statusCode === 400) throw error
    throw portableError('Invalid portable archive')
  }
}

async function parsePortablePackage(bytes: Buffer): Promise<{ manifest: PortableManifest, data: PortableData, files: Map<string, Buffer> }> {
  if (!bytes.length || bytes.length > PORTABLE_LIMITS.archiveBytes) throw portableError('Portable archive exceeds size limit')
  let directory
  try {
    directory = await Open.buffer(bytes)
  }
  catch { throw portableError('Invalid portable ZIP archive') }
  if (directory.files.length > PORTABLE_LIMITS.entries) throw portableError('Too many portable archive entries')
  const entries = new Map<string, Buffer>()
  const seen = new Set<string>()
  let total = 0
  for (const file of directory.files) {
    const path = file.path
    const mode = (file.externalFileAttributes >>> 16) & 0xf000
    if (seen.has(path) || mode === 0xa000 || (file.flags & 1)) throw portableError('Unsafe or duplicate portable archive entry')
    seen.add(path)
    if (file.type === 'Directory') {
      if (path !== 'data/' && path !== 'uploads/' && !(path.startsWith('uploads/') && path.endsWith('/') && safeStorageKey(path.slice(8, -1)))) throw portableError('Unsafe portable directory')
      continue
    }
    const metadata = path === 'manifest.json' || path === 'data/campaign.json'
    if (file.type !== 'File' || mode === 0xa000 || (file.flags & 1) || (!metadata && (!path.startsWith('uploads/') || !safeStorageKey(path.slice(8)))) || entries.has(path)) throw portableError('Unsafe or duplicate portable archive entry')
    const limit = metadata ? PORTABLE_LIMITS.jsonBytes : PORTABLE_LIMITS.fileBytes
    if (file.uncompressedSize > limit) throw portableError('Portable entry exceeds size limit')
    const chunks: Buffer[] = []
    let size = 0
    for await (const chunk of file.stream()) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      size += buffer.length
      total += buffer.length
      if (size > limit || total > PORTABLE_LIMITS.unpackedBytes) throw portableError('Portable archive exceeds unpacked size limit')
      chunks.push(buffer)
    }
    if (size !== file.uncompressedSize) throw portableError('Portable archive size mismatch')
    entries.set(path, Buffer.concat(chunks))
  }
  let manifest: PortableManifest
  let data: PortableData
  try {
    manifest = JSON.parse(entries.get('manifest.json')!.toString())
    data = JSON.parse(entries.get('data/campaign.json')!.toString())
  }
  catch { throw portableError('Invalid portable JSON data') }
  if (manifest?.product !== 'dungeon-master-eboard' || manifest.formatVersion !== PORTABLE_FORMAT_VERSION || (!Number.isInteger(manifest.schemaVersion) || (manifest.schemaVersion !== 73 && manifest.schemaVersion < BASELINE_SCHEMA_VERSION)) || !UUID_PATTERN.test(manifest.campaignUuid) || !Array.isArray(manifest.files) || typeof manifest.createdAt !== 'string') throw portableError('Unsupported portable manifest')
  const files = new Map<string, Buffer>()
  for (const file of manifest.files) {
    if (!file || typeof file.path !== 'string' || !file.path.startsWith('uploads/') || !safeStorageKey(file.path.slice(8)) || files.has(file.path.slice(8)) || !Number.isInteger(file.sizeBytes) || !/^[a-f0-9]{64}$/.test(file.sha256) || typeof file.mimeType !== 'string') throw portableError('Invalid portable file manifest')
    const content = entries.get(file.path)
    if (!content || content.length !== file.sizeBytes || sha256(content) !== file.sha256) throw portableError('Missing portable file or checksum mismatch')
    await validateAsset({ filename: file.path, mimeType: file.mimeType, data: content })
    files.set(file.path.slice(8), content)
  }
  if (entries.size !== files.size + 2) throw portableError('Unlisted portable archive files')
  // Supply the migration defaults for packages created before board folders.
  if (manifest.schemaVersion === 73 && data?.tables && Array.isArray(data.tables.boards) && Array.isArray(data.tables.board_tiles) && !Object.hasOwn(data.tables, 'board_folders')) {
    data.tables.board_folders = []
    for (const board of data.tables.boards) Object.assign(board.values, {
      folder_id: null, board_type: null, display_order: 0, archived_at: null,
      settings_json: '{"version":1,"grid":{"size":20,"visible":true,"snap":true},"background":{"color":"#202124","fit":"cover","opacity":1}}',
    })
    for (const tile of data.tables.board_tiles) Object.assign(tile.values, { locked: 0, schema_version: 1 })
  }
  return { manifest, data, files }
}
