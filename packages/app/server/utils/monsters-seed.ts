import type Database from 'better-sqlite3'
import { PATHFINDER2E_MONSTERS, SAVAGE_WORLDS_MONSTERS, type SystemMonster } from './system-monsters'
import { normalizeMonsterTaxonomy } from './monster-taxonomy'

// Map bundled D&D creature type → icon category
const TYPE_ICON_MAP: Record<string, string> = {
  aberration: 'aberration',
  beast: 'beast',
  celestial: 'celestial',
  construct: 'construct',
  dragon: 'dragon',
  elemental: 'elemental',
  fey: 'fey',
  fiend: 'fiend',
  giant: 'giant',
  humanoid: 'humanoid',
  monstrosity: 'monstrosity',
  ooze: 'ooze',
  plant: 'plant',
  undead: 'undead',
  swarm: 'swarm',
}

function getIconType(type: string | null | undefined): string {
  if (!type || typeof type !== 'string') return 'humanoid'
  const lower = type.toLowerCase()
  for (const [key] of Object.entries(TYPE_ICON_MAP)) {
    if (lower.includes(key)) return key
  }
  return 'humanoid'
}

function parseCr(cr: string | number | null): string {
  if (cr === null || cr === undefined) return '0'
  if (typeof cr === 'number') {
    // Convert fractions back to string: 0.125→1/8, 0.25→1/4, 0.5→1/2
    if (cr === 0.125) return '1/8'
    if (cr === 0.25) return '1/4'
    if (cr === 0.5) return '1/2'
    return String(Math.round(cr))
  }
  return String(cr)
}

function safeJson(val: unknown): string | null {
  if (val === null || val === undefined) return null
  if (typeof val === 'string') return val || null
  if (typeof val === 'number' || typeof val === 'boolean') return String(val)
  return JSON.stringify(val) || null
}

function safeStr(val: unknown): string | null {
  if (val === null || val === undefined) return null
  if (typeof val === 'string') return val || null
  // Bundled SRD data may store type/size as {name, key} objects.
  if (typeof val === 'object' && val !== null && 'key' in val) return (val as { key: string }).key || null
  return String(val) || null
}

interface BundledDndMonster {
  slug: string
  name: string
  challenge_rating: string | number
  type: string | null
  size: string | null
  alignment: string | null
  armor_class: number
  armor_desc: string | null
  hit_points: number
  hit_dice: string | null
  speed: Record<string, number> | string | null
  strength: number
  dexterity: number
  constitution: number
  intelligence: number
  wisdom: number
  charisma: number
  strength_save: number | null
  dexterity_save: number | null
  constitution_save: number | null
  intelligence_save: number | null
  wisdom_save: number | null
  charisma_save: number | null
  perception: number | null
  skills: Record<string, number> | unknown[] | null
  damage_vulnerabilities: unknown
  damage_resistances: unknown
  damage_immunities: unknown
  condition_immunities: unknown
  senses: unknown
  languages: unknown
  xp: number | null
  special_abilities: { name: string; desc: string }[]
  actions: { name: string; desc: string; attack_bonus?: number; damage_dice?: string }[]
  bonus_actions: { name: string; desc: string }[] | null
  reactions: { name: string; desc: string }[] | null
  legendary_desc: string | null
  legendary_actions: { name: string; desc: string }[] | null
  lair_desc: string | null
  lair_actions: { name: string; desc: string }[] | null
}

async function loadBundledMonsters(): Promise<BundledDndMonster[] | null> {
  try {
    const storage = useStorage('assets:server')
    const raw = await storage.getItem('monsters-srd.json')
    // Nitro may return the JSON value as-is (array) or as a string (double-encoded)
    if (Array.isArray(raw) && raw.length > 0) return raw as BundledDndMonster[]
    if (typeof raw === 'string' && raw.length > 2) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) return parsed as BundledDndMonster[]
    }
  }
  catch { /* bundled data is optional; never fall back to a network source */ }
  return null
}

export async function seedMonstersIfEmpty(db: Database.Database): Promise<void> {
  const count = (db.prepare('SELECT COUNT(*) as c FROM monsters WHERE source = ?').get('srd') as { c: number }).c
  if (count > 0) return

  console.log('🐉 Seeding monsters from bundled SRD data...')

  const insert = db.prepare(`
    INSERT OR IGNORE INTO monsters (
      slug, name, cr, type, size, alignment,
      ac, ac_desc, hp, hp_desc, speed,
      str, dex, con, int, wis, cha,
      str_save, dex_save, con_save, int_save, wis_save, cha_save,
      perception, skills,
      damage_vulnerabilities, damage_resistances, damage_immunities, condition_immunities,
      senses, languages, challenge_rating, xp,
      special_abilities, actions, bonus_actions, reactions,
      legendary_desc, legendary_actions, lair_desc, lair_actions,
      icon_type, source
      , system_key
    ) VALUES (
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?,
      ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?
    )
  `)

  const insertMany = db.transaction((monsters: BundledDndMonster[]) => {
    for (const m of monsters) {
      const slug = m.slug || m.name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')
      insert.run(
        slug, m.name, parseCr(m.challenge_rating), safeStr(m.type), safeStr(m.size), safeStr(m.alignment),
        m.armor_class ?? 10, safeStr(m.armor_desc), m.hit_points ?? 1, safeStr(m.hit_dice),
        safeJson(m.speed),
        m.strength ?? 10, m.dexterity ?? 10, m.constitution ?? 10, m.intelligence ?? 10, m.wisdom ?? 10, m.charisma ?? 10,
        m.strength_save ?? null, m.dexterity_save ?? null, m.constitution_save ?? null,
        m.intelligence_save ?? null, m.wisdom_save ?? null, m.charisma_save ?? null,
        m.perception ?? null, safeJson(m.skills),
        safeJson(m.damage_vulnerabilities), safeJson(m.damage_resistances),
        safeJson(m.damage_immunities), safeJson(m.condition_immunities),
        safeJson(m.senses), safeJson(m.languages), parseCr(m.challenge_rating), m.xp ?? null,
        safeJson(m.special_abilities), safeJson(m.actions),
        safeJson(m.bonus_actions), safeJson(m.reactions),
        safeStr(m.legendary_desc), safeJson(m.legendary_actions),
        safeStr(m.lair_desc), safeJson(m.lair_actions),
        getIconType(m.type), 'srd', 'dnd5e',
      )
    }
  })

  let total = 0

  // Try bundled local data first (no internet required)
  const localMonsters = await loadBundledMonsters()
  if (localMonsters && localMonsters.length > 0) {
    insertMany(localMonsters)
    total = localMonsters.length
    console.log(`✅ Seeded ${total} monsters from bundled local SRD data`)
  }
  else console.warn('⚠️ Bundled monster data is missing. No external source will be contacted.')

  if (total > 0) {
    db.exec(`INSERT INTO monsters_fts(monsters_fts) VALUES('rebuild')`)
  }
}

/** Load the local starter bestiaries for non-D&D systems. */
export async function seedSystemMonstersIfEmpty(db: Database.Database): Promise<void> {
  const columns = [
    'slug', 'name', 'cr', 'type', 'size', 'alignment', 'ac', 'ac_desc', 'hp', 'hp_desc', 'speed',
    'str', 'dex', 'con', 'int', 'wis', 'cha', 'perception', 'skills', 'senses', 'languages',
    'special_abilities', 'actions', 'icon_type', 'source', 'system_key',
  ] as const
  const insert = db.prepare(`INSERT OR IGNORE INTO monsters (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`)

  const insertMany = db.transaction((monsters: SystemMonster[]) => {
    for (const raw of monsters) {
      const m = normalizeMonsterTaxonomy(raw) as SystemMonster
      const record = m as unknown as Record<string, unknown>
      insert.run(...columns.map(column => record[column] ?? null))
    }
  })

  const loadAsset = async (name: string, fallback: SystemMonster[]) => {
    try {
      const raw = await useStorage('assets:server').getItem(name)
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
      return Array.isArray(parsed) && parsed.length ? parsed as SystemMonster[] : fallback
    }
    catch { return fallback }
  }
  const bundled = [
    ...await loadAsset('monsters-pathfinder2e.json', PATHFINDER2E_MONSTERS),
    ...await loadAsset('monsters-savage-worlds.json', SAVAGE_WORLDS_MONSTERS),
  ]
  // Keep the installed PF2e compendium aligned with the bundled asset. This
  // also removes records from a previously imported catalog on next startup.
  const bundledPf2eSlugs = new Set(bundled.filter(m => m.system_key === 'pf2e').map(m => m.slug))
  const stalePf2eIds = (db.prepare("SELECT id, slug FROM monsters WHERE source = 'pf2e-local'").all() as Array<{ id: number; slug: string }>)
    .filter(row => !bundledPf2eSlugs.has(row.slug)).map(row => row.id)
  if (stalePf2eIds.length) {
    const remove = db.prepare('DELETE FROM monsters WHERE id = ?')
    db.transaction(() => { for (const id of stalePf2eIds) remove.run(id) })()
  }
  const existing = db.prepare("SELECT COUNT(*) AS c FROM monsters WHERE system_key IN ('pf2e', 'savage-worlds')").get() as { c: number }
  if (existing.c < bundled.length) {
    db.prepare("DELETE FROM monsters WHERE source IN ('pf2e-local', 'savage-worlds-local')").run()
    insertMany(bundled)
    db.exec(`INSERT INTO monsters_fts(monsters_fts) VALUES('rebuild')`)
    console.log(`✅ Seeded ${bundled.length} local PF2e/Savage Worlds monsters`)
  }
  else {
    // Repair databases created before taxonomy inference was added. This is a
    // data-only update: AC, HP and all stat-block fields remain untouched.
    const repair = db.prepare('UPDATE monsters SET type = ?, icon_type = ? WHERE id = ?')
    const repaired = db.transaction(() => {
      const rows = db.prepare("SELECT id, name, type, icon_type, special_abilities, actions FROM monsters WHERE type IS NULL OR type = 'unknown' OR icon_type IS NULL OR icon_type = 'unknown'").all() as Array<Record<string, unknown>>
      for (const row of rows) {
        const fixed = normalizeMonsterTaxonomy(row)
        repair.run(fixed.type, fixed.icon_type, row.id)
      }
      return rows.length
    })()
    if (repaired > 0 || stalePf2eIds.length > 0) db.exec(`INSERT INTO monsters_fts(monsters_fts) VALUES('rebuild')`)
  }
}
