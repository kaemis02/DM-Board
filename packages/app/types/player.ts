// Player-to-Entity relation types (what a player knows/has discovered)
export const PLAYER_RELATION_TYPES = [
  'knows',
  'discovered',
  'created',
  'owns',
  'visited',
  'interested',
  'allied',
  'hostile',
  'met',
  'heard_of',
  'researched',
  'forgotten',
  'believesIn',
  'worships',
  'friend',
  'rival',
  'contact',
  'informant',
  'nemesis',
  'betrayer',
  'protector',
  'ward',
  'mentor',
  'student',
  'employer',
  'employee',
  'master',
  'servant',
  'family',
  'spouse',
  'parent',
  'child',
  'sibling',
  'lover',
] as const

export type PlayerRelationType = (typeof PLAYER_RELATION_TYPES)[number]

export interface PlayerMetadata {
  player_name?: string | null // Real name of the player (Spielername)
  inspiration?: number // DM inspiration counter
  email?: string | null
  phone?: string | null
  discord?: string | null
  notes?: string | null
  birthday?: { year: number, month: number, day: number } | null // Character birthday in game calendar
  showBirthdayInCalendar?: boolean // Whether to show birthday in calendar overview
  hp_current?: number | null
  hp_max?: number | null
  mana_current?: number | null
  mana_max?: number | null
  stamina_current?: number | null
  stamina_max?: number | null
  [key: string]: unknown
}

export interface PlayerCounts {
  characters: number // NPCs controlled by this player
  items: number
  locations: number
  factions: number
  lore: number
  sessions: number
  documents: number
  images: number
  hasStats?: boolean
}

export interface Player {
  id: number
  name: string
  description: string | null
  image_url?: string | null
  location_id?: number | null
  folder_id?: number | null
  metadata: PlayerMetadata | null
  created_at: string
  updated_at: string
  archived_at?: string | null
  _counts?: PlayerCounts
  tags?: string[]
}
