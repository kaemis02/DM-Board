import { getDb } from '../../../utils/db'
import { writeCampaignSetting } from '../../../utils/settings'

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || id < 1) throw createError({ statusCode: 400, message: 'Campaign ID is required' })
  const db = getDb()
  if (!db.prepare('SELECT 1 FROM campaigns WHERE id = ? AND deleted_at IS NULL').get(id)) throw createError({ statusCode: 404, message: 'Campaign not found' })
  const body = await readBody(event)
  const assetUrl = body?.assetUrl ?? null
  if (assetUrl !== null && (typeof assetUrl !== 'string' || assetUrl.length > 2048)) throw createError({ statusCode: 400, message: 'Invalid assetUrl' })
  if (assetUrl === null) {
    writeCampaignSetting(db, id, 'stats.bgAssetUrl', '')
  }
  else {
    writeCampaignSetting(db, id, 'stats.bgAssetUrl', assetUrl)
  }
  return { assetUrl }
})
