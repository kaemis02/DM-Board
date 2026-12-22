import Database from 'better-sqlite3'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createBaselineSchema, migrations } from '../../server/utils/migrations'

let db: Database.Database
let request: { query?: Record<string, string>, params?: Record<string, string>, body?: unknown } = {}
vi.mock('../../server/utils/db', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../server/utils/db')>()
  return { ...original, getDb: () => db }
})
beforeAll(() => {
  vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
  vi.stubGlobal('getQuery', () => request.query ?? {})
  vi.stubGlobal('getRouterParam', (_event: unknown, key: string) => request.params?.[key])
  vi.stubGlobal('readBody', async () => request.body)
  vi.stubGlobal('createError', (value: { statusCode: number, message: string }) => Object.assign(new Error(value.message), { statusCode: value.statusCode }))
})
afterAll(() => vi.unstubAllGlobals())
beforeEach(() => {
  db = new Database(':memory:')
  db.pragma('foreign_keys = ON')
  createBaselineSchema(db)
  db.prepare("INSERT INTO campaigns (name) VALUES ('Baseline API')").run()
  request = { query: { campaignId: '1' } }
})
afterEach(() => db.close())
async function call(loader: () => Promise<{ default: unknown }>) {
  const handler = (await loader()).default as (event: unknown) => unknown
  return await handler({})
}
const domains = [
  ['NPC', () => import('../../server/api/npcs/[id]/counts.get'), () => import('../../server/api/npcs/batch-counts.get')],
  ['Player', () => import('../../server/api/players/[id]/counts.get'), () => import('../../server/api/players/batch-counts.get')],
  ['Item', () => import('../../server/api/items/[id]/counts.get'), () => import('../../server/api/items/batch-counts.get')],
  ['Faction', () => import('../../server/api/factions/[id]/counts.get'), () => import('../../server/api/factions/batch-counts.get')],
  ['Lore', () => import('../../server/api/lore/[id]/counts.get'), () => import('../../server/api/lore/batch-counts.get')],
] as const

function entity(type = 'NPC', campaignId = 1) {
  return Number(db.prepare('INSERT INTO entities (campaign_id, type_id, name) VALUES (?, (SELECT id FROM entity_types WHERE name = ?), ?)').run(campaignId, type, 'Synthetic ' + type).lastInsertRowid)
}
describe('clean baseline API compatibility', () => {
  for (const [type, single, batch] of domains) {
    it(`returns ${type} counts without groups field`, async () => {
      const id = entity(type)
      request.params = { id: String(id) }
      const single_result = await call(single) as Record<string, unknown>
      expect(single_result).not.toHaveProperty('groups')
      const counts = await call(batch) as Record<string, unknown>
      const entity_counts = counts[String(id)] as Record<string, unknown> | undefined
      expect(entity_counts).not.toHaveProperty('groups')
    })
  }
  it('lists, creates and deduplicates entity pins on a schema without group_id', async () => {
    expect(await call(() => import('../../server/api/pinboard/index.get'))).toEqual([])
    const id = entity()
    request.body = { campaignId: 1, entityId: id }
    expect(await call(() => import('../../server/api/pinboard/index.post'))).toMatchObject({ success: true })
    expect(await call(() => import('../../server/api/pinboard/index.get'))).toMatchObject([{ id, type: 'NPC' }])
    await expect(call(() => import('../../server/api/pinboard/index.post'))).rejects.toMatchObject({ statusCode: 409 })
    request.body = { campaignId: 1 }
    await expect(call(() => import('../../server/api/pinboard/index.post'))).rejects.toMatchObject({ statusCode: 400 })
  })
  it('rejects pins owned by another campaign', async () => {
    db.prepare("INSERT INTO campaigns (name) VALUES ('Other')").run()
    request.body = { campaignId: 1, entityId: entity('NPC', 2) }
    await expect(call(() => import('../../server/api/pinboard/index.post'))).rejects.toMatchObject({ statusCode: 404 })
  })
})
