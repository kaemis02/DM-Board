import { getDb } from '~~/server/utils/db'
import type { CampaignMap } from '~~/types/map'

export default defineEventHandler(async (event) => {
  const db = getDb()
  const id = getRouterParam(event, 'id')

  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Location ID required' })
  }

  const map = db
    .prepare(
      `SELECT * FROM campaign_maps
       WHERE entity_id = ? AND deleted_at IS NULL
       ORDER BY created_at ASC LIMIT 1`,
    )
    .get(Number(id)) as CampaignMap | null

  return map || null
})
