import { getDb } from '../../utils/db'

export default defineEventHandler(async (event) => {
  const campaignId = getQuery(event).campaignId as string
  if (!campaignId) throw createError({ statusCode: 400, message: 'campaignId required' })
  const db = getDb()

  const rows = db.prepare(`
    SELECT lp.id, lp.campaign_id, lp.asset_id, lp.title, lp.description, lp.tags,
           lp.created_at, lp.updated_at,
           a.storage_key, a.original_filename, a.mime_type, a.size_bytes,
           ca.storage_key AS cover_storage_key
    FROM library_pdfs lp
    JOIN assets a ON a.id = lp.asset_id
    LEFT JOIN assets ca ON ca.id = lp.cover_asset_id
    WHERE lp.campaign_id = ?
    ORDER BY lp.created_at DESC
  `).all(campaignId) as any[]

  return rows.map(r => ({
    id: r.id,
    campaignId: r.campaign_id,
    assetId: r.asset_id,
    title: r.title,
    description: r.description,
    tags: JSON.parse(r.tags || '[]'),
    storageKey: r.storage_key,
    originalName: r.original_filename,
    mimeType: r.mime_type,
    size: r.size_bytes,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    coverStorageKey: r.cover_storage_key ?? null,
  }))
})
