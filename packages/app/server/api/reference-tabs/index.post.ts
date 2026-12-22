import { getDb } from '../../utils/db'
import { randomUUID } from 'node:crypto'

export default defineEventHandler(async (event) => {
  const db = getDb()
  const body = await readBody<{ campaignId: number, name: string, columns?: string[] }>(event)

  if (!body.campaignId || !body.name?.trim()) {
    throw createError({ statusCode: 400, message: 'campaignId and name are required' })
  }

  const maxOrder = db.prepare(
    'SELECT COALESCE(MAX(sort_order), -1) + 1 AS next FROM reference_tabs WHERE campaign_id = ?',
  ).get(body.campaignId) as { next: number }

  const result = db.prepare(`
    INSERT INTO reference_tabs (uuid, campaign_id, name, columns, sort_order)
    VALUES (?, ?, ?, ?, ?)
  `).run(randomUUID(), body.campaignId, body.name.trim(), JSON.stringify(body.columns ?? []), maxOrder.next)

  return db.prepare('SELECT * FROM reference_tabs WHERE id = ?').get(result.lastInsertRowid) as Record<string, unknown>
})
