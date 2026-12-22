import { getDb } from '../../utils/db'
import { readCampaignSetting } from '../../utils/settings'
import { DND5E_REFERENCE_TABLES } from '../../utils/dnd5e-reference-data'
import { PATHFINDER2E_REFERENCE_TABLES } from '../../utils/pathfinder2e-reference-data'
import { SAVAGE_WORLDS_REFERENCE_TABLES } from '../../utils/savage-worlds-reference-data'

const SYSTEM_TABLES = {
  dnd5e: DND5E_REFERENCE_TABLES,
  pf2e: PATHFINDER2E_REFERENCE_TABLES,
  'savage-worlds': SAVAGE_WORLDS_REFERENCE_TABLES,
} as const

export default defineEventHandler((event) => {
  const campaignId = Number(getQuery(event).campaignId)
  if (!Number.isInteger(campaignId) || campaignId < 1) throw createError({ statusCode: 400, message: 'campaignId required' })

  const db = getDb()
  if (!db.prepare('SELECT 1 FROM campaigns WHERE id = ? AND deleted_at IS NULL').get(campaignId)) {
    throw createError({ statusCode: 404, message: 'Campaign not found' })
  }

  let systemId = 'other'
  try {
    const raw = JSON.parse(readCampaignSetting(db, campaignId, 'game_system') || '{}') as { id?: string; name?: string }
    const value = `${raw.id ?? ''} ${raw.name ?? ''}`.toLowerCase()
    if (/dnd|d&d|dungeons\s*and\s*dragons/.test(value)) systemId = 'dnd5e'
    else if (/pf2e|pathfinder/.test(value)) systemId = 'pf2e'
    else if (/savage[ -]?worlds/.test(value)) systemId = 'savage-worlds'
  }
  catch { /* use other */ }

  return {
    systemId,
    tables: SYSTEM_TABLES[systemId as keyof typeof SYSTEM_TABLES] ?? [],
  }
})
