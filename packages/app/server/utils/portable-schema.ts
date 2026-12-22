import type Database from 'better-sqlite3'

export const PORTABLE_FORMAT_VERSION = 1
export const PORTABLE_LIMITS = { archiveBytes: 128 * 1024 * 1024, unpackedBytes: 256 * 1024 * 1024, fileBytes: 50 * 1024 * 1024, jsonBytes: 32 * 1024 * 1024, entries: 5000, rows: 100_000 } as const
export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
export type Scalar = string | number | null
export type Row = Record<string, Scalar>
export type Reference = { $ref: { table: string, key: string } }
export type PortableRecord = { key: string, values: Record<string, Scalar | Reference> }
export type PortableData = { tables: Record<string, PortableRecord[]> }
export interface PortableManifest {
  product: 'dungeon-master-eboard'
  formatVersion: 1
  schemaVersion: number
  campaignUuid: string
  createdAt: string
  files: Array<{ path: string, sizeBytes: number, sha256: string, mimeType: string }>
}

// Explicit domain allowlist: settings, credentials, FTS shadow tables and retired domains never enter a package.
export const PORTABLE_TABLES = [
  'campaigns', 'entity_types', 'entities', 'entity_relations', 'tags', 'entity_tags',
  'races', 'classes', 'item_types', 'item_rarities', 'entity_folders', 'entity_images', 'entity_documents',
  'sessions', 'session_mentions', 'session_attendance', 'session_images', 'session_audio', 'audio_markers',
  'calendar_config', 'calendar_months', 'calendar_weekdays', 'calendar_moons', 'calendar_events',
  'calendar_seasons', 'calendar_event_entities', 'calendar_weather', 'climate_zones', 'climate_zone_seasons',
  'campaign_maps', 'map_markers', 'map_areas', 'map_climate_areas', 'map_fog', 'currencies',
  'campaign_notes', 'pinboard', 'stat_templates', 'stat_template_groups', 'stat_template_fields', 'entity_stats',
  'assets', 'board_folders', 'boards', 'board_tiles', 'campaign_preferences',
] as const

export const GLOBAL_DEFINITIONS = new Set(['entity_types', 'races', 'classes', 'item_types', 'item_rarities', 'stat_templates'])
export const SHARED_NAMES = new Set(['entity_types', 'races', 'classes', 'item_types', 'item_rarities', 'tags'])
export const CHILD_OWNERS: Record<string, [string, string]> = {
  entity_relations: ['entities', 'from_entity_id'], entity_tags: ['entities', 'entity_id'],
  entity_images: ['entities', 'entity_id'], entity_documents: ['entities', 'entity_id'], entity_stats: ['entities', 'entity_id'],
  session_mentions: ['sessions', 'session_id'], session_attendance: ['sessions', 'session_id'],
  session_images: ['sessions', 'session_id'], session_audio: ['sessions', 'session_id'], audio_markers: ['session_audio', 'audio_id'],
  calendar_event_entities: ['calendar_events', 'event_id'], climate_zone_seasons: ['climate_zones', 'zone_id'],
  map_markers: ['campaign_maps', 'map_id'], map_areas: ['campaign_maps', 'map_id'],
  map_climate_areas: ['campaign_maps', 'map_id'], map_fog: ['campaign_maps', 'map_id'],
  stat_template_groups: ['stat_templates', 'template_id'], stat_template_fields: ['stat_template_groups', 'group_id'],
  encounter_participants: ['encounters', 'encounter_id'], encounter_effects: ['encounter_participants', 'participant_id'],
  board_tiles: ['boards', 'board_id'],
}
// Encounter tables are listed separately to keep their ownership chain explicit.
export const ALL_PORTABLE_TABLES = [...PORTABLE_TABLES, 'encounters', 'encounter_participants', 'encounter_effects']
export interface Column { name: string, type: string, notnull: number, pk: number }
export interface ForeignKey { table: string, from: string, to: string }
export interface TableInfo { columns: Column[], foreignKeys: ForeignKey[], primary: Column[] }
export type Schema = Map<string, TableInfo>

export function portableSchema(db: Database.Database): Schema {
  const schema: Schema = new Map()
  for (const table of ALL_PORTABLE_TABLES) {
    const columns = (db.prepare(`PRAGMA table_info(${table})`).all() as Column[]).filter(column => !(table === 'pinboard' && column.name === 'group_id'))
    if (!columns.length) throw new Error(`Portable schema missing table: ${table}`)
    schema.set(table, {
      columns,
      foreignKeys: (db.prepare(`PRAGMA foreign_key_list(${table})`).all() as ForeignKey[]).filter(key => columns.some(column => column.name === key.from)),
      primary: columns.filter(column => column.pk).sort((a, b) => a.pk - b.pk),
    })
  }
  return schema
}

export function isReference(value: unknown): value is Reference {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const object = value as Record<string, unknown>
  if (Object.keys(object).length !== 1 || !object.$ref || typeof object.$ref !== 'object') return false
  const ref = object.$ref as Record<string, unknown>
  return Object.keys(ref).length === 2 && typeof ref.table === 'string' && typeof ref.key === 'string'
}

export function portableError(message: string): Error & { statusCode: number } {
  return Object.assign(new Error(message), { statusCode: 400, statusMessage: message })
}

export function safeStorageKey(key: string): boolean {
  return key.length <= 240 && /^[a-zA-Z0-9_-][a-zA-Z0-9_./-]*$/.test(key)
    && key.split('/').every(part => part !== '' && part !== '.' && part !== '..')
}

export const FILE_COLUMNS: Record<string, string[]> = {
  entities: ['image_url'], entity_images: ['image_url'], entity_documents: ['file_path'],
  session_images: ['image_url'], session_audio: ['audio_url'], campaign_maps: ['image_url'], assets: ['storage_key'],
}

export function storageKey(value: string): string | null {
  if (/^https?:\/\//i.test(value)) return null
  const key = value.replace(/^\/(api\/uploads|uploads|documents)\//, '')
  if (!safeStorageKey(key)) throw portableError('Invalid upload reference in campaign')
  return key
}
