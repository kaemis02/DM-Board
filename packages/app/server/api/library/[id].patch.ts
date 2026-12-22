import { getDb } from '../../utils/db'

export default defineEventHandler(async (event) => {
  const campaignId = getQuery(event).campaignId as string
  if (!campaignId) throw createError({ statusCode: 400, message: 'campaignId required' })
  const id = Number(getRouterParam(event, 'id'))
  const body = await readBody<{ title?: string; description?: string; tags?: string[]; coverAssetId?: number | null }>(event)

  const db = getDb()

  const existing = db.prepare(`SELECT id FROM library_pdfs WHERE id = ? AND campaign_id = ?`).get(id, campaignId)
  if (!existing) throw createError({ statusCode: 404, message: 'Not found' })

  const fields: string[] = []
  const values: unknown[] = []

  if (body.title !== undefined) { fields.push('title = ?'); values.push(body.title.trim()) }
  if (body.description !== undefined) { fields.push('description = ?'); values.push(body.description) }
  if (body.tags !== undefined) { fields.push('tags = ?'); values.push(JSON.stringify(body.tags)) }
  if (body.coverAssetId !== undefined) { fields.push('cover_asset_id = ?'); values.push(body.coverAssetId ?? null) }

  if (fields.length === 0) throw createError({ statusCode: 400, message: 'Nothing to update' })

  fields.push('updated_at = datetime(\'now\')')
  values.push(id, campaignId)

  db.prepare(`UPDATE library_pdfs SET ${fields.join(', ')} WHERE id = ? AND campaign_id = ?`).run(...values)

  return { success: true }
})
