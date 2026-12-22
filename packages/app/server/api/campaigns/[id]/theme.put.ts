import { getDb } from '../../../utils/db'
import { writeCampaignSetting } from '../../../utils/settings'
import { THEME_NAMES } from '../../../../app/composables/themes'

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || id < 1) throw createError({ statusCode: 400, message: 'Campaign ID is required' })
  const db = getDb()
  if (!db.prepare('SELECT 1 FROM campaigns WHERE id = ? AND deleted_at IS NULL').get(id)) throw createError({ statusCode: 404, message: 'Campaign not found' })
  const body = await readBody<{ theme: string }>(event)
  if (!body?.theme || !(THEME_NAMES as string[]).includes(body.theme)) throw createError({ statusCode: 400, message: 'Invalid theme name' })
  writeCampaignSetting(db, id, 'theme', body.theme)
  return { theme: body.theme }
})
