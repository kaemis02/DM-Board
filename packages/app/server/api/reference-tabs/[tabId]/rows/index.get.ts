import { getDb } from '../../../../utils/db'

export default defineEventHandler((event) => {
  const db = getDb()
  const tabId = getRouterParam(event, 'tabId')

  if (!tabId) throw createError({ statusCode: 400, message: 'tabId is required' })

  const rows = db.prepare(`
    SELECT id, uuid, tab_id, data, sort_order, created_at
    FROM reference_tab_rows
    WHERE tab_id = ?
    ORDER BY sort_order ASC, id ASC
  `).all(tabId) as Array<{ id: number, uuid: string, tab_id: number, data: string, sort_order: number, created_at: string }>

  return rows.map(r => ({ ...r, data: JSON.parse(r.data) as Record<string, string> }))
})
