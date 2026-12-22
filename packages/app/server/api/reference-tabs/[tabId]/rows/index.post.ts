import { getDb } from '../../../../utils/db'
import { randomUUID } from 'node:crypto'

export default defineEventHandler(async (event) => {
  const db = getDb()
  const tabId = getRouterParam(event, 'tabId')
  const body = await readBody<{ data?: Record<string, string> }>(event)

  if (!tabId) throw createError({ statusCode: 400, message: 'tabId is required' })

  const tab = db.prepare('SELECT id FROM reference_tabs WHERE id = ?').get(tabId)
  if (!tab) throw createError({ statusCode: 404, message: 'Tab not found' })

  const maxOrder = db.prepare(
    'SELECT COALESCE(MAX(sort_order), -1) + 1 AS next FROM reference_tab_rows WHERE tab_id = ?',
  ).get(tabId) as { next: number }

  const result = db.prepare(`
    INSERT INTO reference_tab_rows (uuid, tab_id, data, sort_order)
    VALUES (?, ?, ?, ?)
  `).run(randomUUID(), tabId, JSON.stringify(body.data ?? {}), maxOrder.next)

  const row = db.prepare('SELECT * FROM reference_tab_rows WHERE id = ?').get(result.lastInsertRowid) as Record<string, unknown>
  return { ...row, data: JSON.parse(row.data as string) as Record<string, string> }
})
