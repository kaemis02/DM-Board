import { createHash } from 'node:crypto'
import type Database from 'better-sqlite3'
import { portableCampaignPreferences } from './portable-policy'
import {
  portableSchema, portableError, GLOBAL_DEFINITIONS, CHILD_OWNERS, FILE_COLUMNS,
  type Row, type Schema, type PortableData, type PortableRecord, type Reference,
} from './portable-schema'

function derivedUuid(identity: string): string {
  const bytes = createHash('sha256').update(identity).digest().subarray(0, 16)
  bytes[6] = ((bytes[6] ?? 0) & 15) | 80
  bytes[8] = ((bytes[8] ?? 0) & 63) | 128
  const hex = bytes.toString('hex')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

const embeddedTables: Record<string, string> = {
  entityId: 'entities', entity_id: 'entities', npcId: 'entities', locationId: 'entities', itemId: 'entities', loreId: 'entities',
  location_id: 'entities', parent_entity_id: 'entities', source_entity_id: 'entities',
  assetId: 'assets', asset_id: 'assets', backgroundAssetId: 'assets',
  boardId: 'boards', board_id: 'boards', mapId: 'campaign_maps', map_id: 'campaign_maps',
  encounterId: 'encounters', encounter_id: 'encounters', sessionId: 'sessions', session_id: 'sessions',
  noteId: 'campaign_notes', templateId: 'stat_templates',
}
const entityLinkTypes = new Set(['npc', 'location', 'item', 'faction', 'lore', 'player', 'quest', 'entity'])

/** JSON resource IDs and Markdown links use stable tokens inside portable text. */
export function encodeEmbedded(value: string, lookup: (table: string, id: number) => string | undefined): string {
  const links = (text: string) => text.replace(/\{\{([a-z]+):(\d+)\}\}/gi, (match, type: string, id: string) => {
    const table = type.toLowerCase() === 'session' ? 'sessions' : entityLinkTypes.has(type.toLowerCase()) ? 'entities' : null
    const key = table ? lookup(table, Number(id)) : undefined
    return key ? `{{${type}:@${key}}}` : match
  })
  function visit(input: unknown, name = ''): unknown {
    if (typeof input === 'number' && embeddedTables[name]) {
      const table = embeddedTables[name]!
      const key = lookup(table, input)
      return key ? `eboard-ref:${table}:${key}` : null
    }
    if (typeof input === 'string') return links(input)
    if (Array.isArray(input)) return input.map(value => visit(value, name))
    if (input && typeof input === 'object') return Object.fromEntries(Object.entries(input).map(([key, value]) => [key, visit(value, key)]))
    return input
  }
  try {
    return JSON.stringify(visit(JSON.parse(value)))
  }
  catch { return links(value) }
}

export function decodeEmbedded(value: string, lookup: (table: string, key: string) => number | undefined): string {
  const links = (text: string) => text.replace(/\{\{([a-z]+):@([0-9a-f-]{36})\}\}/gi, (_match, type: string, key: string) => {
    const table = type.toLowerCase() === 'session' ? 'sessions' : 'entities'
    const id = lookup(table, key)
    if (id === undefined) throw portableError('Missing embedded resource reference')
    return `{{${type}:${id}}}`
  })
  function visit(input: unknown): unknown {
    if (typeof input === 'string') {
      const match = /^eboard-ref:([a-z_]+):([0-9a-f-]{36})$/.exec(input)
      if (match) {
        const id = lookup(match[1]!, match[2]!)
        if (id === undefined) throw portableError('Missing embedded resource reference')
        return id
      }
      return links(input)
    }
    if (Array.isArray(input)) return input.map(visit)
    if (input && typeof input === 'object') return Object.fromEntries(Object.entries(input).map(([key, value]) => [key, visit(value)]))
    return input
  }
  const marker = /^eboard-ref:([a-z_]+):([0-9a-f-]{36})$/.exec(value)
  if (marker) {
    const id = lookup(marker[1]!, marker[2]!)
    if (id === undefined) throw portableError('Missing embedded resource reference')
    return String(id)
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(value)
  }
  catch { return links(value) }
  return JSON.stringify(visit(parsed))
}

export function snapshotCampaign(db: Database.Database, campaignId: number) {
  return db.transaction(() => {
    const schema = portableSchema(db)
    const campaign = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(campaignId) as Row | undefined
    if (!campaign || typeof campaign.uuid !== 'string') throw portableError('Campaign not found')
    const all = new Map<string, Row[]>()
    const selected = new Map<string, Set<Row>>()
    for (const [table, info] of schema) {
      const rows = (db.prepare(`SELECT * FROM ${table}`).all() as Row[]).filter(row => table !== 'pinboard' || row.entity_id !== null)
      all.set(table, rows)
      const initial = rows.filter(row => table === 'campaigns'
        ? row.id === campaignId
        : info.columns.some(column => column.name === 'campaign_id') ? row.campaign_id === campaignId : GLOBAL_DEFINITIONS.has(table))
      selected.set(table, new Set(initial))
    }
    for (let pass = 0; pass < schema.size; pass++) {
      let added = 0
      for (const [table, [owner, column]] of Object.entries(CHILD_OWNERS)) {
        const ids = new Set([...selected.get(owner)!].map(row => row.id))
        for (const row of all.get(table)!) {
          if (ids.has(row[column]) && !selected.get(table)!.has(row)) {
            selected.get(table)!.add(row)
            added++
          }
        }
      }
      // Tags are global definitions, but only tags actually used by this campaign are included.
      for (const row of selected.get('entity_tags')!) {
        const tag = all.get('tags')!.find(tag => tag.id === row.tag_id)
        if (tag && !selected.get('tags')!.has(tag)) {
          selected.get('tags')!.add(tag)
          added++
        }
      }
      if (!added) break
    }
    const allowedPreferences = new Set(portableCampaignPreferences([...selected.get('campaign_preferences')!] as Array<Row & { key: string, value: string }>).map(row => row.key))
    selected.set('campaign_preferences', new Set([...selected.get('campaign_preferences')!].filter(row => allowedPreferences.has(String(row.key)))))
    const strings = [...selected.values()].flatMap(rows => [...rows].flatMap(row => Object.values(row).filter((value): value is string => typeof value === 'string')))
    for (const asset of all.get('assets')!) {
      if (asset.campaign_id === null && typeof asset.storage_key === 'string' && strings.some(text => text.includes(asset.storage_key as string))) selected.get('assets')!.add(asset)
    }
    // A board can use a global asset only by numeric foreign key/JSON reference.
    const globalAssetIds = new Set<number>()
    for (const row of selected.get('boards')!) if (typeof row.background_asset_id === 'number') globalAssetIds.add(row.background_asset_id)
    for (const text of strings) encodeEmbedded(text, (table, id) => {
      if (table === 'assets') globalAssetIds.add(id)
      return undefined
    })
    for (const asset of all.get('assets')!) if (asset.campaign_id === null && globalAssetIds.has(Number(asset.id))) selected.get('assets')!.add(asset)
    const keys = new Map<Row, string>()
    for (const [table, rows] of selected) {
      for (const row of rows) {
        const primary = schema.get(table)!.primary.map(column => row[column.name])
        keys.set(row, typeof row.uuid === 'string' ? row.uuid : derivedUuid(`${campaign.uuid}:${table}:${JSON.stringify(primary)}`))
      }
    }
    const lookup = (table: string, id: number): string | undefined => {
      const row = [...(selected.get(table) ?? [])].find(row => row.id === id)
      return row ? keys.get(row) : undefined
    }
    const tables: PortableData['tables'] = {}
    for (const [table, rows] of selected) {
      const info = schema.get(table)!
      tables[table] = []
      const preferences = table === 'campaign_preferences' ? new Set(portableCampaignPreferences([...rows] as Array<Row & { key: string, value: string }>).map(row => row.key)) : null
      for (const row of rows) {
        if (preferences && !preferences.has(String(row.key))) continue
        const values: PortableRecord['values'] = {}
        for (const column of info.columns) {
          if (column.name === 'id' || /token|password|credential|api.?key|oauth/i.test(column.name)) continue
          let value = row[column.name] ?? null
          const foreign = info.foreignKeys.find(key => key.from === column.name)
          if (foreign && value !== null) {
            const target = [...(selected.get(foreign.table) ?? [])].find(row => row[foreign.to || 'id'] === value)
            if (!target) {
              if (column.notnull) throw portableError(`Campaign has an out-of-scope reference: ${table}.${column.name}`)
              values[column.name] = null
              continue
            }
            values[column.name] = { $ref: { table: foreign.table, key: keys.get(target)! } }
          }
          else {
            if (typeof value === 'string' && !FILE_COLUMNS[table]?.includes(column.name)) value = encodeEmbedded(value, lookup)
            // Historical source tracking has no SQL foreign key and may point to another campaign.
            if (column.name === 'source_entity_id' && typeof value === 'number') value = lookup('entities', value) ? `eboard-ref:entities:${lookup('entities', value)}` : null
            values[column.name] = value
          }
        }
        tables[table]!.push({ key: keys.get(row)!, values })
      }
    }
    return { data: { tables }, campaignUuid: campaign.uuid, rows: selected, schema }
  })()
}

export function referencedUploadKeys(rows: Map<string, Set<Row>>): Set<string> {
  const keys = new Set<string>()
  for (const [table, columns] of Object.entries(FILE_COLUMNS)) {
    for (const row of rows.get(table) ?? []) {
      for (const column of columns) {
        const value = row[column]
        if (typeof value === 'string' && value && !/^https?:\/\//i.test(value)) keys.add(value.replace(/^\/(api\/uploads|uploads|documents)\//, ''))
      }
    }
  }
  return keys
}

export function referenceTarget(schema: Schema, table: string, column: string, value: Reference): boolean {
  const foreign = schema.get(table)?.foreignKeys.find(key => key.from === column)
  return foreign?.table === value.$ref.table
}
