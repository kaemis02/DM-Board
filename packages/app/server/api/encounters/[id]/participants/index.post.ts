import { getDb } from '../../../../utils/db'

interface EntityRow {
  id: number
  name: string
  type_name: string
  image_url: string | null
}

interface ParticipantInput {
  entityId: number
  currentHp?: number
  maxHp?: number
}

interface MonsterInput {
  monsterId: number
  name: string
  currentHp?: number
  maxHp?: number
  ac?: number
}

export default defineEventHandler(async (event) => {
  const db = getDb()
  const encounterId = getRouterParam(event, 'id')
  const body = await readBody(event)

  if (!encounterId) {
    throw createError({ statusCode: 400, message: 'Encounter ID is required' })
  }

  // Verify encounter exists
  const encounter = db.prepare(
    'SELECT id FROM encounters WHERE id = ? AND deleted_at IS NULL',
  ).get(encounterId)

  if (!encounter) {
    throw createError({ statusCode: 404, message: 'Encounter not found' })
  }

  // Get current max sort_order
  const maxOrder = db.prepare(
    'SELECT COALESCE(MAX(sort_order), -1) as max_order FROM encounter_participants WHERE encounter_id = ?',
  ).get(encounterId) as { max_order: number }
  let sortOrder = maxOrder.max_order + 1

  // Handle monster participant (from compendium)
  if (body.monster) {
    const mon = body.monster as MonsterInput
    if (!mon.monsterId || !mon.name) throw createError({ statusCode: 400, message: 'monsterId and name are required' })

    const dupCount = db.prepare(
      'SELECT COUNT(*) as cnt FROM encounter_participants WHERE encounter_id = ? AND monster_id = ?',
    ).get(encounterId, mon.monsterId) as { cnt: number }

    // Fetch legendary actions count from compendium
    const monsterData = db.prepare(
      'SELECT legendary_actions FROM monsters WHERE id = ?',
    ).get(mon.monsterId) as { legendary_actions: string | null } | undefined

    let legendaryMax = 0
    if (monsterData?.legendary_actions) {
      try {
        const legActions = JSON.parse(monsterData.legendary_actions)
        if (Array.isArray(legActions) && legActions.length > 0) legendaryMax = 3
      }
      catch { /* invalid json, leave 0 */ }
    }

    db.prepare(`
      INSERT INTO encounter_participants (encounter_id, monster_id, display_name, duplicate_index, current_hp, max_hp, monster_ac, legendary_actions_max, legendary_actions_current, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      encounterId,
      mon.monsterId,
      dupCount.cnt > 0 ? `${mon.name} ${dupCount.cnt + 1}` : mon.name,
      dupCount.cnt,
      mon.currentHp ?? 0,
      mon.maxHp ?? 0,
      mon.ac ?? null,
      legendaryMax,
      legendaryMax,
      sortOrder,
    )
  }
  else {
    // Support both formats: { entityIds: number[] } or { participants: ParticipantInput[] }
    let inputs: ParticipantInput[]

    if (body.participants && Array.isArray(body.participants)) {
      inputs = body.participants
    }
    else if (body.entityIds && Array.isArray(body.entityIds)) {
      inputs = body.entityIds.map((id: number) => ({ entityId: id }))
    }
    else {
      throw createError({ statusCode: 400, message: 'participants, entityIds or monster is required' })
    }

    const insertStmt = db.prepare(`
      INSERT INTO encounter_participants (encounter_id, entity_id, display_name, duplicate_index, current_hp, max_hp, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)

    const insertMany = db.transaction(() => {
      for (const input of inputs) {
        const entity = db.prepare(`
          SELECT e.id, e.name, et.name as type_name, e.image_url
          FROM entities e
          JOIN entity_types et ON et.id = e.type_id
          WHERE e.id = ? AND e.deleted_at IS NULL
        `).get(input.entityId) as EntityRow | undefined

        if (!entity) continue

        const dupCount = db.prepare(
          'SELECT COUNT(*) as cnt FROM encounter_participants WHERE encounter_id = ? AND entity_id = ?',
        ).get(encounterId, input.entityId) as { cnt: number }

        // NPCs and Players: only one instance per encounter
        if (dupCount.cnt > 0 && (entity.type_name === 'NPC' || entity.type_name === 'Player')) {
          throw createError({ statusCode: 409, message: `${entity.name} is already in this encounter` })
        }

        insertStmt.run(
          encounterId,
          input.entityId,
          entity.name,
          dupCount.cnt,
          input.currentHp ?? 0,
          input.maxHp ?? 0,
          sortOrder++,
        )
      }
    })

    insertMany()
  }

  // Return updated encounter with participants
  const updatedEncounter = db.prepare(`
    SELECT id, campaign_id, session_id, name, status, round, current_turn_index, has_lair_actions,
      created_at, updated_at, finished_at
    FROM encounters
    WHERE id = ? AND deleted_at IS NULL
  `).get(encounterId) as Record<string, unknown>

  const participants = db.prepare(`
    SELECT
      ep.id, ep.encounter_id, ep.entity_id, ep.monster_id, ep.monster_ac, ep.display_name, ep.duplicate_index,
      ep.initiative, ep.current_hp, ep.max_hp, ep.temp_hp, ep.sort_order, ep.is_ko, ep.notes,
      ep.legendary_actions_max, ep.legendary_actions_current,
      et.name as entity_type,
      COALESCE(e.image_url, (SELECT ei.image_url FROM entity_images ei WHERE ei.entity_id = ep.entity_id AND ei.is_primary = 1 LIMIT 1)) as entity_image,
      m.icon_type as monster_icon_type, m.type as monster_type, m.cr as monster_cr
    FROM encounter_participants ep
    LEFT JOIN entities e ON e.id = ep.entity_id
    LEFT JOIN entity_types et ON et.id = e.type_id
    LEFT JOIN monsters m ON m.id = ep.monster_id
    WHERE ep.encounter_id = ?
    ORDER BY ep.sort_order ASC
  `).all(encounterId) as Record<string, unknown>[]

  const effectsStmt = db.prepare('SELECT * FROM encounter_effects WHERE participant_id = ?')
  for (const p of participants) {
    p.effects = effectsStmt.all(p.id)
  }

  return { ...updatedEncounter, participants }
})
