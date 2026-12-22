import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { lstat, mkdir, mkdtemp, open, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import type Database from 'better-sqlite3'
import { BASELINE_SCHEMA_VERSION } from './migrations'
import { getCurrentVersion } from './db'
import { getUploadPath } from './paths'
import { assetPath, thumbnailKey, validateAsset } from './assets'
import { portableCampaignPreferences } from './portable-policy'
import { sha256, readPortablePackage } from './portable-package'
import { decodeEmbedded, referenceTarget } from './portable-snapshot'
import {
  portableSchema, portableError, isReference, SHARED_NAMES, CHILD_OWNERS, FILE_COLUMNS,
  UUID_PATTERN, PORTABLE_LIMITS, storageKey,
  type Row, type Schema, type PortableData, type PortableManifest, type PortableRecord, type Scalar,
} from './portable-schema'

function requireObject(input: unknown): asserts input is Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw portableError('Invalid portable data object')
}
const identity = (table: string, key: string) => `${table}:${key}`

function validateLogicalData(schema: Schema, manifest: PortableManifest, data: PortableData, files: Map<string, Buffer>) {
  requireObject(data)
  if (Object.keys(data).some(key => key !== 'tables')) throw portableError('Unexpected portable data section')
  requireObject(data.tables)
  const records = new Map<string, PortableRecord>()
  let count = 0
  for (const [table, rows] of Object.entries(data.tables)) {
    const info = schema.get(table)
    if (!info || !Array.isArray(rows)) throw portableError('Unsupported portable table')
    const columns = info.columns.filter(column => column.name !== 'id' && !/token|password|credential|api.?key|oauth/i.test(column.name))
    for (const row of rows) {
      requireObject(row)
      if (Object.keys(row).some(key => key !== 'key' && key !== 'values') || !UUID_PATTERN.test(row.key) || records.has(identity(table, row.key))) throw portableError('Invalid or duplicate portable record')
      requireObject(row.values)
      if (Object.keys(row.values).length !== columns.length || columns.some(column => !Object.hasOwn(row.values, column.name))) throw portableError('Portable record columns do not match schema')
      for (const column of columns) {
        const value = row.values[column.name]
        if (isReference(value)) {
          if (!referenceTarget(schema, table, column.name, value) || !UUID_PATTERN.test(value.$ref.key)) throw portableError('Invalid portable foreign key')
        }
        else {
          if (value !== null && typeof value !== 'string' && (typeof value !== 'number' || !Number.isFinite(value))) throw portableError('Invalid portable scalar value')
          if (value === null && column.notnull) throw portableError('Missing required portable value')
          if (value !== null && info.foreignKeys.some(key => key.from === column.name)) throw portableError('Numeric local foreign keys are not portable')
          if (value !== null && /TEXT/i.test(column.type) && typeof value !== 'string') throw portableError('Expected portable text value')
          if (value !== null && /INTEGER|REAL/i.test(column.type) && typeof value !== 'number' && !(column.name === 'source_entity_id' && typeof value === 'string' && /^eboard-ref:entities:[0-9a-f-]{36}$/.test(value))) throw portableError('Expected portable numeric value')
          if (column.name === 'source_entity_id' && typeof value === 'number') throw portableError('Numeric source references are not portable')
          if (column.name === 'uuid' && value !== row.key) throw portableError('Portable UUID mismatch')
        }
      }
      if (++count > PORTABLE_LIMITS.rows) throw portableError('Too many portable records')
      records.set(identity(table, row.key), row)
    }
  }
  if (schema.size !== Object.keys(data.tables).length || data.tables.campaigns?.length !== 1 || data.tables.campaigns[0]!.key !== manifest.campaignUuid) throw portableError('Invalid portable campaign root')
  const dummyIds = new Map([...records.keys()].map((key, index) => [key, index + 1]))
  const lookup = (table: string, key: string) => dummyIds.get(identity(table, key))
  const referencedFiles = new Set<string>()
  for (const [table, rows] of Object.entries(data.tables)) {
    for (const row of rows) {
      for (const [column, value] of Object.entries(row.values)) {
        if (isReference(value)) {
          if (!records.has(identity(value.$ref.table, value.$ref.key))) throw portableError('Missing portable foreign key target')
        }
        else if (typeof value === 'string') {
          if (FILE_COLUMNS[table]?.includes(column)) {
            if (value) {
              const key = storageKey(value)
              if (key) referencedFiles.add(key)
            }
          }
          else decodeEmbedded(value, lookup)
          for (const match of value.matchAll(/\/(?:api\/uploads|uploads)\/([a-zA-Z0-9_./-]+)/g)) referencedFiles.add(match[1]!)
        }
      }
      const campaign = row.values.campaign_id
      if (campaign !== undefined && !(table === 'assets' && campaign === null) && (!isReference(campaign) || campaign.$ref.table !== 'campaigns' || campaign.$ref.key !== manifest.campaignUuid)) throw portableError('Portable campaign ownership mismatch')
      const owner = CHILD_OWNERS[table]
      if (owner && !isReference(row.values[owner[1]])) throw portableError('Missing portable owner')
      if (table === 'campaign_preferences') {
        const preference = { key: String(row.values.key), value: String(row.values.value) }
        if (!portableCampaignPreferences([preference]).length) throw portableError('Sensitive or unsupported portable preference')
      }
      if (table === 'assets') {
        const key = String(row.values.storage_key)
        const bytes = files.get(key)
        if (!bytes || bytes.length !== row.values.size_bytes || (row.values.sha256 !== null && sha256(bytes) !== row.values.sha256)) throw portableError('Portable asset metadata mismatch')
        const entry = manifest.files.find(file => file.path === `uploads/${key}`)
        if (entry?.mimeType !== row.values.mime_type) throw portableError('Portable asset MIME mismatch')
      }
    }
  }
  for (const key of referencedFiles) if (!files.has(key)) throw portableError('Campaign references a missing portable upload')
  // Bare filenames embedded by legacy Markdown are also valid references.
  const text = [...records.values()].flatMap(row => Object.values(row.values).filter((value): value is string => typeof value === 'string'))
  for (const key of files.keys()) if (!referencedFiles.has(key) && !text.some(value => value.includes(key))) throw portableError('Portable upload is not used by this campaign')
}

function comparable(row: Record<string, unknown>): string {
  return JSON.stringify(Object.fromEntries(Object.entries(row).filter(([key]) => !['id', 'created_at', 'updated_at'].includes(key)).sort(([a], [b]) => a.localeCompare(b))))
}

function insertLogicalData(db: Database.Database, schema: Schema, manifest: PortableManifest, data: PortableData) {
  return db.transaction(() => {
    if (db.prepare('SELECT 1 FROM campaigns WHERE uuid = ?').get(manifest.campaignUuid)) throw portableError('This campaign UUID already exists; import into another installation')
    db.pragma('defer_foreign_keys = ON')
    const ids = new Map<string, number>()
    const reused = new Set<string>()
    for (const [table, rows] of Object.entries(data.tables)) {
      const info = schema.get(table)!
      if (!info.columns.some(column => column.name === 'id')) continue
      const max = db.prepare(`SELECT COALESCE(MAX(id), 0) AS id FROM ${table}`).get() as { id: number }
      const sequence = db.prepare('SELECT seq FROM sqlite_sequence WHERE name = ?').get(table) as { seq: number } | undefined
      let nextId = Math.max(max.id, sequence?.seq ?? 0) + 1
      for (const row of rows) {
        const key = identity(table, row.key)
        let existing: Row | undefined
        if (SHARED_NAMES.has(table)) existing = db.prepare(`SELECT * FROM ${table} WHERE name = ?`).get(row.values.name) as Row | undefined
        if (table === 'assets' && row.values.campaign_id === null) existing = db.prepare('SELECT * FROM assets WHERE uuid = ? AND campaign_id IS NULL').get(row.key) as Row | undefined
        if (existing) {
          if (comparable(existing) !== comparable(row.values)) throw portableError(`Conflicting global definition: ${table}`)
          ids.set(key, Number(existing.id))
          reused.add(key)
        }
        else ids.set(key, nextId++)
      }
    }
    const lookup = (table: string, key: string) => ids.get(identity(table, key))
    let importedRecords = 0
    for (const [table, rows] of Object.entries(data.tables)) {
      for (const row of rows) {
        if (reused.has(identity(table, row.key))) continue
        const values: Record<string, Scalar> = {}
        if (schema.get(table)!.columns.some(column => column.name === 'id')) values.id = lookup(table, row.key)!
        for (const [column, value] of Object.entries(row.values)) {
          if (isReference(value)) {
            const id = lookup(value.$ref.table, value.$ref.key)
            if (id === undefined) throw portableError('Unsupported composite foreign key')
            values[column] = id
          }
          else if (typeof value === 'string' && !FILE_COLUMNS[table]?.includes(column)) {
            const marker = /^eboard-ref:([a-z_]+):([0-9a-f-]{36})$/.exec(value)
            values[column] = marker ? lookup(marker[1]!, marker[2]!) ?? null : decodeEmbedded(value, lookup)
          }
          else values[column] = value
        }
        const columns = Object.keys(values)
        db.prepare(`INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`).run(...columns.map(column => values[column]!))
        importedRecords++
      }
    }
    // Triggers and FK enforcement also run on a populated destination, without touching its existing campaign rows.
    const invalid = db.pragma('foreign_key_check') as unknown[]
    if (invalid.length) throw portableError('Imported campaign contains invalid foreign keys')
    return { campaignId: lookup('campaigns', manifest.campaignUuid)!, campaignUuid: manifest.campaignUuid, importedRecords }
  }).immediate()
}

async function ensureUploadParents(key: string) {
  let parent = getUploadPath()
  await mkdir(parent, { recursive: true })
  for (const component of key.split('/').slice(0, -1)) {
    parent = join(parent, component)
    await mkdir(parent, { recursive: true })
    const info = await lstat(parent)
    if (info.isSymbolicLink() || !info.isDirectory()) throw portableError('Invalid upload directory')
  }
}

export async function importPortablePackage(db: Database.Database, bytes: Buffer) {
  await mkdir(getUploadPath(), { recursive: true })
  const lockPath = join(getUploadPath(), '.portable-import.lock')
  let lock
  try {
    lock = await open(lockPath, 'wx')
  }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') throw portableError('Another portable import is in progress')
    throw error
  }
  try {
    return await importWithLock(db, bytes)
  }
  finally {
    await lock.close()
    await rm(lockPath, { force: true })
  }
}

async function importWithLock(db: Database.Database, bytes: Buffer) {
  if (getCurrentVersion(db) < BASELINE_SCHEMA_VERSION) throw portableError('Unsupported database schema')
  const { manifest, data, files } = await readPortablePackage(bytes)
  const schema = portableSchema(db)
  validateLogicalData(schema, manifest, data, files)
  if (db.prepare('SELECT 1 FROM campaigns WHERE uuid = ?').get(manifest.campaignUuid)) throw portableError('This campaign UUID already exists; import into another installation')
  const staging = await mkdtemp(join(tmpdir(), 'eboard-import-'))
  const created: string[] = []
  try {
    const prepared = new Map(files)
    for (const asset of data.tables.assets!) {
      if (typeof asset.values.mime_type === 'string' && asset.values.mime_type.startsWith('image/')) {
        const key = String(asset.values.storage_key)
        const result = await validateAsset({ filename: key, mimeType: asset.values.mime_type, data: files.get(key)! })
        if (result.thumbnail) {
          const thumbnail = thumbnailKey(key)
          const original = prepared.get(thumbnail)
          if (original && sha256(original) !== sha256(result.thumbnail)) throw portableError('Portable upload conflicts with a generated thumbnail')
          prepared.set(thumbnail, result.thumbnail)
        }
      }
    }
    for (const [key, content] of prepared) {
      const stage = join(staging, randomUUID())
      await writeFile(stage, content, { flag: 'wx' })
      await ensureUploadParents(key)
      const target = assetPath(key)
      try {
        const destination = await open(target, 'wx')
        created.push(target)
        try {
          await destination.writeFile(content)
        }
        finally {
          await destination.close()
        }
      }
      catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
        const info = await lstat(target)
        if (!info.isFile() || info.isSymbolicLink() || sha256(await readFile(target)) !== sha256(content)) throw portableError('Existing upload conflicts with portable package')
      }
    }
    const result = insertLogicalData(db, schema, manifest, data)
    return { ...result, filesImported: files.size }
  }
  catch (error) {
    await Promise.allSettled(created.map(file => rm(file, { force: true })))
    if (/^SQLITE_CONSTRAINT/.test((error as { code?: string }).code ?? '')) throw portableError('Portable data conflicts with existing data or violates a constraint')
    throw error
  }
  finally {
    await rm(staging, { recursive: true, force: true })
  }
}

export async function previewPortablePackage(db: Database.Database, bytes: Buffer) {
  const { manifest, data, files } = await readPortablePackage(bytes)
  validateLogicalData(portableSchema(db), manifest, data, files)
  if (db.prepare('SELECT 1 FROM campaigns WHERE uuid = ?').get(manifest.campaignUuid)) throw portableError('This campaign UUID already exists; import into another installation')
  const types = new Map(data.tables.entity_types!.map(row => [row.key, String(row.values.name)]))
  const entityCounts: Record<string, number> = {}
  for (const entity of data.tables.entities!) {
    const ref = entity.values.type_id
    if (isReference(ref)) {
      const name = types.get(ref.$ref.key)!
      entityCounts[name] = (entityCounts[name] ?? 0) + 1
    }
  }
  const campaign = data.tables.campaigns![0]!.values
  return {
    campaignName: String(campaign.name), description: campaign.description ? String(campaign.description) : undefined,
    exportType: 'full' as const, entityCounts, sessionCount: data.tables.sessions!.length,
    mapCount: data.tables.campaign_maps!.length, boardCount: data.tables.boards!.length,
    fileCount: files.size, hasCalendar: data.tables.calendar_months!.length > 0,
  }
}
