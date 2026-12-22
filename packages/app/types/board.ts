import { BOARD_GRID_SIZE, BOARD_MAX_DIMENSION, constrainBoardRect, type BoardRect, type BoardSize } from './board-geometry'

export const BOARD_DOCUMENT_VERSION = 1
export const BOARD_TILE_KINDS = ['markdown', 'image', 'label', 'web', 'zone', 'fog', 'pdf', 'npc', 'location', 'item', 'lore', 'encounter', 'player', 'faction', 'monster', 'dice'] as const
export type BoardTileKind = typeof BOARD_TILE_KINDS[number]
export const BOARD_ENTITY_TILE_KINDS = ['npc', 'location', 'item', 'lore', 'encounter', 'player', 'faction', 'monster'] as const
export type BoardEntityTileKind = typeof BOARD_ENTITY_TILE_KINDS[number]

export interface BoardTileStyle {
  opacity?: number // 0–1; default 1
  fontSize?: number // px; for markdown and label tiles
  textColor?: string // CSS color; for markdown and label tiles
  bgEnabled?: boolean // show background fill; default true (false for label)
  borderEnabled?: boolean // show border; default true
}

export interface BoardTile extends BoardRect {
  uuid: string
  kind: BoardTileKind
  zIndex: number
  locked: boolean
  data: {
    version: 1
    // markdown
    markdown?: string
    // image
    assetId?: number
    fogEnabled?: boolean
    // label
    label?: string
    labelColor?: string
    // web
    url?: string
    webTitle?: string
    // zone
    zoneColor?: string
    zoneLabel?: string
    // pdf
    pdfAssetId?: number
    pdfTitle?: string
    pdfStorageKey?: string
    // entity tiles (npc, location, item, lore, encounter, player, faction, monster)
    entityId?: number
    entityUuid?: string
    entityName?: string
    entityDescription?: string
    entityImageKey?: string
    entityCollapsed?: boolean
    entityHp?: number
    entityMaxHp?: number
    // dice tile
    diceHistory?: Array<{ notation: string, results: number[], total: number, ts: number }>
    // per-tile appearance (all kinds)
    style?: BoardTileStyle
  }
}

const ALLOWED_DATA_KEYS: Record<BoardTileKind, string[]> = {
  markdown: ['version', 'markdown', 'style'],
  image: ['version', 'assetId', 'fogEnabled', 'style'],
  label: ['version', 'label', 'labelColor', 'style'],
  web: ['version', 'url', 'webTitle', 'style'],
  zone: ['version', 'zoneColor', 'zoneLabel', 'style'],
  fog: ['version', 'style'],
  pdf: ['version', 'pdfAssetId', 'pdfTitle', 'pdfStorageKey', 'style'],
  npc: ['version', 'entityId', 'entityUuid', 'entityName', 'entityDescription', 'entityImageKey', 'entityCollapsed', 'entityHp', 'entityMaxHp', 'style'],
  location: ['version', 'entityId', 'entityUuid', 'entityName', 'entityDescription', 'entityImageKey', 'entityCollapsed', 'entityHp', 'entityMaxHp', 'style'],
  item: ['version', 'entityId', 'entityUuid', 'entityName', 'entityDescription', 'entityImageKey', 'entityCollapsed', 'entityHp', 'entityMaxHp', 'style'],
  lore: ['version', 'entityId', 'entityUuid', 'entityName', 'entityDescription', 'entityImageKey', 'entityCollapsed', 'entityHp', 'entityMaxHp', 'style'],
  encounter: ['version', 'entityId', 'entityUuid', 'entityName', 'entityDescription', 'entityImageKey', 'entityCollapsed', 'entityHp', 'entityMaxHp', 'style'],
  player: ['version', 'entityId', 'entityUuid', 'entityName', 'entityDescription', 'entityImageKey', 'entityCollapsed', 'entityHp', 'entityMaxHp', 'style'],
  faction: ['version', 'entityId', 'entityUuid', 'entityName', 'entityDescription', 'entityImageKey', 'entityCollapsed', 'entityHp', 'entityMaxHp', 'style'],
  monster: ['version', 'entityId', 'entityUuid', 'entityName', 'entityDescription', 'entityImageKey', 'entityCollapsed', 'entityHp', 'entityMaxHp', 'style'],
  dice: ['version', 'diceHistory', 'style'],
}

/** Accept any board size that is grid-aligned and within the maximum dimension. */
export function isBoardPreset(size: BoardSize): boolean {
  return (
    Number.isInteger(size.width) && Number.isInteger(size.height)
    && size.width >= BOARD_GRID_SIZE && size.height >= BOARD_GRID_SIZE
    && size.width <= BOARD_MAX_DIMENSION && size.height <= BOARD_MAX_DIMENSION
    && size.width % BOARD_GRID_SIZE === 0 && size.height % BOARD_GRID_SIZE === 0
  )
}

/** Shared geometry and content checks for board writes. */
export function validateBoardTile(tile: BoardTile, board: BoardSize): boolean {
  if (!tile || typeof tile !== 'object' || typeof tile.uuid !== 'string'
    || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(tile.uuid)
    || !BOARD_TILE_KINDS.includes(tile.kind) || !Number.isSafeInteger(tile.zIndex)
    || typeof tile.locked !== 'boolean' || !tile.data || typeof tile.data !== 'object' || Array.isArray(tile.data) || tile.data.version !== BOARD_DOCUMENT_VERSION
    || Object.keys(tile).some(key => !['uuid', 'kind', 'x', 'y', 'width', 'height', 'zIndex', 'locked', 'data'].includes(key))
    || Object.keys(tile.data).some(key => !ALLOWED_DATA_KEYS[tile.kind].includes(key))) return false
  if (tile.kind === 'markdown' && (typeof tile.data.markdown !== 'string' || tile.data.markdown.length > 100_000)) return false
  if (tile.kind === 'image' && (!Number.isSafeInteger(tile.data.assetId) || tile.data.assetId! < 1)) return false
  if (tile.kind === 'label' && tile.data.label !== undefined && (typeof tile.data.label !== 'string' || tile.data.label.length > 500)) return false
  if (tile.kind === 'web' && tile.data.url !== undefined && (typeof tile.data.url !== 'string' || tile.data.url.length > 2048)) return false
  if (tile.kind === 'pdf' && (!Number.isSafeInteger(tile.data.pdfAssetId) || tile.data.pdfAssetId! < 1)) return false
  if (BOARD_ENTITY_TILE_KINDS.includes(tile.kind as BoardEntityTileKind) && (!Number.isSafeInteger(tile.data.entityId) || tile.data.entityId! < 1)) return false
  if (tile.data.style !== undefined) {
    const s = tile.data.style
    if (typeof s !== 'object' || Array.isArray(s)) return false
    if (s.opacity !== undefined && (typeof s.opacity !== 'number' || s.opacity < 0 || s.opacity > 1)) return false
    if (s.fontSize !== undefined && (typeof s.fontSize !== 'number' || s.fontSize < 8 || s.fontSize > 128)) return false
    if (s.textColor !== undefined && typeof s.textColor !== 'string') return false
    if (s.bgEnabled !== undefined && typeof s.bgEnabled !== 'boolean') return false
    if (s.borderEnabled !== undefined && typeof s.borderEnabled !== 'boolean') return false
  }
  try {
    const bounded = constrainBoardRect(tile, board, false)
    return bounded.x === tile.x && bounded.y === tile.y && bounded.width === tile.width && bounded.height === tile.height
  }
  catch {
    return false
  }
}

export const DEFAULT_BOARD_GRID = { size: BOARD_GRID_SIZE, visible: true, snap: true } as const
