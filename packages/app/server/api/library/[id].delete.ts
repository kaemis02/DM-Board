import { getDb } from '../../utils/db'

export default defineEventHandler(async (event) => {
  const campaignId = getQuery(event).campaignId as string
  if (!campaignId) throw createError({ statusCode: 400, message: 'campaignId required' })
  const id = Number(getRouterParam(event, 'id'))
  const db = getDb()

  const existing = db.prepare(`SELECT id FROM library_pdfs WHERE id = ? AND campaign_id = ?`).get(id, campaignId)
  if (!existing) throw createError({ statusCode: 404, message: 'Not found' })

  db.prepare(`DELETE FROM library_pdfs WHERE id = ? AND campaign_id = ?`).run(id, campaignId)

  return { success: true }
})
