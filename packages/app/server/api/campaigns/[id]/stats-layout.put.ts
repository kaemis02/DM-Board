import { getDb } from '../../../utils/db'
import { writeCampaignSetting } from '../../../utils/settings'

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || id < 1) throw createError({ statusCode: 400, message: 'Campaign ID is required' })
  const db = getDb()
  if (!db.prepare('SELECT 1 FROM campaigns WHERE id = ? AND deleted_at IS NULL').get(id)) throw createError({ statusCode: 404, message: 'Campaign not found' })
  const body = await readBody(event)
  if (!Array.isArray(body) || body.length > 24 || body.some(item => !item || typeof item !== 'object' || typeof item.id !== 'string' || typeof item.visible !== 'boolean')) throw createError({ statusCode: 400, message: 'Invalid Stats layout' })
  writeCampaignSetting(db, id, 'stats.layout', JSON.stringify(body))
  return body
})
