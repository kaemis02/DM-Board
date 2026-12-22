import { getDb } from '../../../utils/db'
import { readCampaignSetting } from '../../../utils/settings'

export default defineEventHandler((event) => {
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || id < 1) throw createError({ statusCode: 400, message: 'Campaign ID is required' })
  const db = getDb()
  if (!db.prepare('SELECT 1 FROM campaigns WHERE id = ? AND deleted_at IS NULL').get(id)) throw createError({ statusCode: 404, message: 'Campaign not found' })
  try {
    return JSON.parse(readCampaignSetting(db, id, 'game_system') || 'null') ?? { id: 'generic', name: 'Generic' }
  }
  catch {
    return { id: 'generic', name: 'Generic' }
  }
})
