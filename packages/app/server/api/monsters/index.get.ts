import { getDb } from '../../utils/db'
import { readCampaignSetting } from '../../utils/settings'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const campaignId = query.campaign_id ? Number(query.campaign_id) : null
  const search = typeof query.q === 'string' ? query.q.trim() : ''
  const crMax = query.cr_max !== undefined ? Number(query.cr_max) : null
  const type = typeof query.type === 'string' ? query.type.trim() : ''
  const limit = Math.min(Number(query.limit ?? 5000), 5000)

  const db = getDb()
  let systemKey = 'dnd5e'
  if (campaignId) {
    try {
      const setting = JSON.parse(readCampaignSetting(db, campaignId, 'game_system') || 'null') as { id?: string } | null
      systemKey = setting?.id || systemKey
    }
    catch { /* use the D&D-compatible default */ }
  }

  // CR fractions map for ordering
  const CR_ORDER: Record<string, number> = {
    '0': 0, '1/8': 0.125, '1/4': 0.25, '1/2': 0.5,
  }
  function crToNum(cr: string): number {
    return CR_ORDER[cr] ?? Number(cr) ?? 0
  }

  let rows: unknown[]

  if (search) {
    // Name search using LIKE (reliable for 3500+ monsters, avoids FTS content-table sync issues)
    const conditions: string[] = ['name LIKE ?', '(system_key = ? OR (source = \'custom\' AND campaign_id = ?))']
    const params: unknown[] = [`${search}%`, systemKey, campaignId ?? -1]

    rows = db.prepare(`
      SELECT id, slug, name, cr, type, size, alignment, ac, hp, str, dex, con, int, wis, cha,
             legendary_actions, icon_type, source, system_key, campaign_id
      FROM monsters
      WHERE ${conditions.join(' AND ')}
      ORDER BY name ASC
      LIMIT ?
    `).all(...params, limit)

    // If prefix search found nothing, try contains search
    if ((rows as unknown[]).length === 0) {
      rows = db.prepare(`
        SELECT id, slug, name, cr, type, size, alignment, ac, hp, str, dex, con, int, wis, cha,
               legendary_actions, icon_type, source, system_key, campaign_id
        FROM monsters
        WHERE name LIKE ?
          AND (system_key = ? OR (source = 'custom' AND campaign_id = ?))
        ORDER BY name ASC
        LIMIT ?
      `).all(`%${search}%`, systemKey, campaignId ?? -1, limit)
    }
  }
  else {
    // Browse all
    const conditions: string[] = ['(system_key = ? OR (source = \'custom\' AND campaign_id = ?))']
    const params: unknown[] = [systemKey, campaignId ?? -1]

    if (type) {
      conditions.push('type LIKE ?')
      params.push(`%${type}%`)
    }

    rows = db.prepare(`
      SELECT id, slug, name, cr, type, size, alignment, ac, hp, str, dex, con, int, wis, cha,
             legendary_actions, icon_type, source, system_key, campaign_id
      FROM monsters
      WHERE ${conditions.join(' AND ')}
      ORDER BY name ASC
      LIMIT ?
    `).all(...params, limit)
  }

  // Apply CR filter client-side (CR is a string like "1/4", "17") after fetch
  if (crMax !== null) {
    rows = (rows as Array<{ cr: string }>).filter(r => crToNum(r.cr) <= crMax)
  }

  return rows
})
