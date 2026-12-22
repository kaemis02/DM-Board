import { getDb } from '../../utils/db'
import { normalizeMonsterTaxonomy } from '../../utils/monster-taxonomy'

export default defineEventHandler(async (event) => {
  const body = await readBody<{
    campaign_id: number
    name: string
    cr?: string
    type?: string
    size?: string
    alignment?: string
    ac?: number
    hp?: number
    hp_desc?: string
    speed?: string
    str?: number; dex?: number; con?: number; int?: number; wis?: number; cha?: number
    legendary_actions_max?: number
    actions?: string
    legendary_actions?: string
    lair_desc?: string
  }>(event)

  if (!body?.name || !body?.campaign_id) {
    throw createError({ statusCode: 400, message: 'name and campaign_id are required' })
  }

  const db = getDb()
  const slug = `custom-${Date.now()}-${body.name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')}`
  const taxonomy = normalizeMonsterTaxonomy({
    name: body.name,
    type: body.type ?? 'humanoid',
  })

  const result = db.prepare(`
    INSERT INTO monsters (
      slug, name, cr, type, size, alignment, ac, hp, hp_desc, speed,
      str, dex, con, int, wis, cha,
      actions, legendary_actions, lair_desc,
      icon_type, source, campaign_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    slug,
    body.name,
    body.cr ?? '0',
    taxonomy.type,
    body.size ?? 'Medium',
    body.alignment ?? null,
    body.ac ?? 10,
    body.hp ?? 10,
    body.hp_desc ?? null,
    body.speed ?? null,
    body.str ?? 10, body.dex ?? 10, body.con ?? 10,
    body.int ?? 10, body.wis ?? 10, body.cha ?? 10,
    body.actions ?? null,
    body.legendary_actions ?? null,
    body.lair_desc ?? null,
    taxonomy.icon_type,
    'custom',
    body.campaign_id,
  )

  // Update FTS
  db.prepare(`INSERT INTO monsters_fts(rowid, name) VALUES (?, ?)`).run(result.lastInsertRowid, body.name)

  return db.prepare('SELECT * FROM monsters WHERE id = ?').get(result.lastInsertRowid)
})
