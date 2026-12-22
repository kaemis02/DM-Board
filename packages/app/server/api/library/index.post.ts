import { getDb } from '../../utils/db'

interface LibraryPdfBody {
  title: string
  assetId: number
  description?: string
  tags?: string[]
}

export default defineEventHandler(async (event) => {
  const campaignId = getQuery(event).campaignId as string
  if (!campaignId) throw createError({ statusCode: 400, message: 'campaignId required' })
  const body = await readBody<LibraryPdfBody>(event)

  if (!body.title?.trim()) throw createError({ statusCode: 400, message: 'title required' })
  if (!body.assetId) throw createError({ statusCode: 400, message: 'assetId required' })

  const db = getDb()

  const result = db.prepare(`
    INSERT INTO library_pdfs (campaign_id, title, asset_id, description, tags)
    VALUES (?, ?, ?, ?, ?)
  `).run(campaignId, body.title.trim(), body.assetId, body.description ?? null, JSON.stringify(body.tags ?? []))

  const row = db.prepare(`
    SELECT lp.id, lp.campaign_id, lp.title, lp.description, lp.tags,
           lp.created_at, lp.updated_at,
           a.storage_key, a.original_filename, a.mime_type, a.size_bytes
    FROM library_pdfs lp
    JOIN assets a ON a.id = lp.asset_id
    WHERE lp.id = ?
  `).get(result.lastInsertRowid) as any

  return {
    id: row.id,
    campaignId: row.campaign_id,
    title: row.title,
    description: row.description,
    tags: JSON.parse(row.tags || '[]'),
    storageKey: row.storage_key,
    originalName: row.original_filename,
    mimeType: row.mime_type,
    size: row.size_bytes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
})
