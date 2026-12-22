import { getDb } from '../../../utils/db'
import { writeCampaignSetting, readCampaignSetting } from '../../../utils/settings'

const VALID_IDS = ['generic', 'fantasy', 'horror', 'gothic', 'dnd5e', 'pf2e', 'savage-worlds', 'other']

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || id < 1) throw createError({ statusCode: 400, message: 'Campaign ID is required' })
  const db = getDb()
  if (!db.prepare('SELECT 1 FROM campaigns WHERE id = ? AND deleted_at IS NULL').get(id)) throw createError({ statusCode: 404, message: 'Campaign not found' })

  // Game system is immutable once set to a real system (not 'other' or legacy generics)
  const existing = readCampaignSetting(db, id, 'game_system')
  if (existing) {
    try {
      const parsed = JSON.parse(existing) as { id: string }
      const lockedSystems = ['dnd5e', 'pf2e', 'savage-worlds']
      if (lockedSystems.includes(parsed.id)) {
        throw createError({ statusCode: 409, message: 'Game system cannot be changed after it has been set' })
      }
    }
    catch (e: any) {
      if (e.statusCode === 409) throw e
    }
  }

  const body = await readBody<{ id: string }>(event)
  if (!body || typeof body.id !== 'string' || !VALID_IDS.includes(body.id)) throw createError({ statusCode: 400, message: 'Invalid game system id' })
  writeCampaignSetting(db, id, 'game_system', JSON.stringify(body))
  return body
})
