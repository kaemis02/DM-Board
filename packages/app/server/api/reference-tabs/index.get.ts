import { getDb } from '../../utils/db'

export default defineEventHandler((event) => {
  const db = getDb()
  const { campaignId } = getQuery(event)

  if (!campaignId) {
    throw createError({ statusCode: 400, message: 'campaignId is required' })
  }

  const tabs = db.prepare(`
    SELECT id, uuid, campaign_id, name, columns, sort_order, created_at
    FROM reference_tabs
    WHERE campaign_id = ?
    ORDER BY sort_order ASC, name ASC
  `).all(campaignId) as Array<{ id: number, uuid: string, campaign_id: number, name: string, columns: string, sort_order: number, created_at: string }>

  return tabs.map(t => ({ ...t, columns: JSON.parse(t.columns) as string[] }))
})
