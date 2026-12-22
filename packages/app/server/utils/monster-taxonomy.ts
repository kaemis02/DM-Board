/** Shared creature taxonomy for bundled and user-imported bestiaries. */
const VALID_TYPES = new Set([
  'aberration', 'animal', 'beast', 'celestial', 'construct', 'dragon',
  'elemental', 'fey', 'fiend', 'giant', 'humanoid', 'monitor', 'monstrosity',
  'ooze', 'plant', 'swarm', 'undead', 'unknown',
])

const TYPE_ALIASES: Record<string, string> = {
  aberrations: 'aberration', animals: 'animal', beasts: 'beast', celestials: 'celestial',
  constructs: 'construct', dragons: 'dragon', elementals: 'elemental', fey: 'fey',
  fiends: 'fiend', giants: 'giant', humanoids: 'humanoid', monitors: 'monitor',
  monstrosities: 'monstrosity', oozes: 'ooze', plants: 'plant', swarms: 'swarm', undead: 'undead',
}

const INFERENCE_RULES: Array<[string, RegExp]> = [
  ['construct', /\b(construct|android|robot|golem|automaton|mechanical|clockwork|animated armor|inevitable)\b/i],
  ['undead', /\b(undead|zombie|skeleton|lich|ghoul|ghost|wraith|specter|vampire|mummy|death knight|revenant)\b/i],
  ['dragon', /\b(dragon|drake|wyvern|wyrm|dracolisk)\b/i],
  ['celestial', /\b(celestial|angel|archon|deva|aasimar|azata|empyreal|planetar|solar)\b/i],
  ['fiend', /\b(fiend|demon|devil|daemon|demodand|abyssal|infernal|hellhound|pit fiend)\b/i],
  ['elemental', /\b(elemental|mephit|genie|djinni|efreeti|salamander|fire spirit|air spirit|water spirit|earth spirit)\b/i],
  ['fey', /\b(fey|pixie|sprite|dryad|nymph|brownie|eladrin|buckawn|korred)\b/i],
  ['plant', /\b(plant|tree|vine|shambler|blight|spore|treant|thorn)\b/i],
  ['ooze', /\b(ooze|slime|blob|jelly|gelatinous|bog scum)\b/i],
  ['giant', /\b(giant|titan|ogre|troll|cyclops|biclops)\b/i],
  ['aberration', /\b(aberration|aboleth|beholder|illithid|mind flayer|star spawn|alien|brain|chaos beast)\b/i],
  ['beast', /\b(animal|ape|badger|bear|bat|beetle|bird|boar|cat|cheetah|crocodile|dog|eagle|fish|fox|frog|hawk|horse|insect|jaguar|leopard|lizard|mammal|monkey|owl|rat|shark|snake|spider|swarm|wasp|wolf|worm|tiger|toad|turtle|viper|whale|bulette)\b/i],
  ['humanoid', /\b(human|elf|dwarf|gnoll|goblin|orc|kobold|halfling|gnome|bugbear|centaur|merfolk|undine|tribal|warrior|soldier|bandit|cultist)\b/i],
]

function valueToText(value: unknown): string {
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (Array.isArray(value)) return value.map(valueToText).filter(Boolean).join(' ')
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>
    const label = record.key ?? record.name ?? record.title ?? record.desc ?? record.description
    if (label !== undefined) return valueToText(label)
    return Object.values(record).map(valueToText).filter(Boolean).join(' ')
  }
  return ''
}

function normalizedType(value: unknown): string {
  const raw = valueToText(value).trim().toLowerCase()
  if (VALID_TYPES.has(raw)) return raw
  return TYPE_ALIASES[raw] ?? 'unknown'
}

export interface MonsterTaxonomyInput {
  name?: unknown
  type?: unknown
  icon_type?: unknown
  special_abilities?: unknown
  actions?: unknown
  description?: unknown
}

export function inferMonsterType(monster: MonsterTaxonomyInput): string {
  const explicit = normalizedType(monster.type)
  if (explicit !== 'unknown') return explicit

  const text = [
    valueToText(monster.name),
    valueToText(monster.description),
    valueToText(monster.special_abilities),
    valueToText(monster.actions),
  ].join(' ')

  for (const [type, pattern] of INFERENCE_RULES) {
    if (pattern.test(text)) return type
  }

  // A generic fantasy creature is more useful than a broken/empty category.
  return 'monstrosity'
}

export function normalizeMonsterTaxonomy<T extends MonsterTaxonomyInput>(monster: T): T {
  const type = inferMonsterType(monster)
  return { ...monster, type, icon_type: type }
}
