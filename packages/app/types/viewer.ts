/** Viewer is a deliberately separate, allowlisted projection: never add GM models here. */
export interface ViewerTile {
  kind: 'text' | 'image' | 'fog' | 'dice'
  x: number
  y: number
  width: number
  height: number
  z: number
  text?: string
  image?: string
  uuid?: string
  dice?: { notation: string, results: number[], total: number }
}
export interface ViewerDocument {
  version: 1
  width: number
  height: number
  background: string
  grid: boolean
  backgroundImage?: string
  backgroundFit?: 'cover' | 'contain' | 'stretch'
  backgroundOpacity?: number
  tiles: ViewerTile[]
  fogCells?: number[]
  fogCellSize?: number
}
export interface ViewerSourceTile {
  uuid: string
  kind: string
  x: number
  y: number
  width: number
  height: number
  zIndex: number
  data: { markdown?: string, assetId?: number, label?: string, name?: string, diceHistory?: { notation: string, results: number[], total: number, ts: number }[] }
}
export type ViewerPolicy = { visible: boolean, summary: string | null }
export interface ViewerSource {
  width: number
  height: number
  color: string
  grid: boolean
  backgroundAssetId?: number | null
  shareBackground?: boolean
  backgroundFit?: 'cover' | 'contain' | 'stretch'
  backgroundOpacity?: number
  tiles: ViewerSourceTile[]
  policies: Record<string, ViewerPolicy>
  fogCells?: number[]
  fogCellSize?: number
}
export interface ViewerProjection { document: ViewerDocument, omitted: number, backgroundFailed: boolean }
const imageData = /^data:image\/(?:png|jpeg|gif|webp);base64,[a-z0-9+/=]+$/i

/** Only explicitly visible items and their chosen public content enter the DTO. */
export async function projectViewer(source: ViewerSource, loadImage: (assetId: number) => Promise<string | null>): Promise<ViewerProjection> {
  const document: ViewerDocument = {
    version: 1,
    width: source.width,
    height: source.height,
    background: /^#[0-9a-f]{6}$/i.test(source.color) ? source.color : '#202124',
    grid: source.grid === true,
    tiles: [],
  }
  let omitted = 0
  let imageBytes = 0
  let backgroundFailed = false
  if (source.shareBackground !== false && Number.isSafeInteger(source.backgroundAssetId)) {
    let image: string | null = null
    try {
      image = await loadImage(source.backgroundAssetId!)
    }
    catch { /* A missing background stays private. */ }
    if (image && image.length <= 28_000_000 && imageData.test(image)) {
      imageBytes += image.length
      document.backgroundImage = image
      document.backgroundFit = source.backgroundFit === 'contain' || source.backgroundFit === 'stretch' ? source.backgroundFit : 'cover'
      document.backgroundOpacity = typeof source.backgroundOpacity === 'number' && Number.isFinite(source.backgroundOpacity) ? Math.max(0, Math.min(1, source.backgroundOpacity)) : 1
    }
    else backgroundFailed = true
  }
  // Include fog cells from board settings (new canvas-based fog)
  if (Array.isArray(source.fogCells) && source.fogCells.length >= 2 && typeof source.fogCellSize === 'number' && source.fogCellSize > 0) {
    // Guard: viewer validates that every cell is an integer; sanitize here to prevent rejection
    const intCells = source.fogCells.map(n => Math.round(n))
    if (intCells.every(n => Number.isInteger(n) && Number.isFinite(n))) {
      document.fogCells = intCells
      document.fogCellSize = Math.round(source.fogCellSize)
    }
  }
  for (const tile of source.tiles) {
    // Skip legacy fog tiles (old system; they are no longer used)
    if (tile.kind === 'fog') continue
    const policy = source.policies[tile.uuid]
    if (!policy?.visible) continue
    if (![tile.x, tile.y, tile.width, tile.height, tile.zIndex].every(Number.isFinite)
      || tile.x < 0 || tile.y < 0 || tile.width <= 0 || tile.height <= 0
      || tile.x + tile.width > source.width || tile.y + tile.height > source.height) {
      omitted++
      continue
    }
    const rect = { x: tile.x, y: tile.y, width: tile.width, height: tile.height, z: tile.zIndex }
    if (policy.summary?.trim()) {
      document.tiles.push({ kind: 'text', ...rect, text: policy.summary })
    }
    else if (tile.kind === 'markdown' && typeof tile.data.markdown === 'string') {
      document.tiles.push({ kind: 'text', ...rect, text: tile.data.markdown })
    }
    else if (tile.kind === 'image' && Number.isSafeInteger(tile.data.assetId)) {
      let image: string | null = null
      try {
        image = await loadImage(tile.data.assetId!)
      }
      catch { /* Failed assets are omitted, never replaced by a private URL. */ }
      if (image && image.length <= 28_000_000 && imageBytes + image.length <= 80_000_000 && imageData.test(image)) {
        imageBytes += image.length
        document.tiles.push({ kind: 'image', ...rect, image })
      }
      else omitted++
    }
    else if (['npc', 'location', 'item', 'lore', 'encounter', 'label'].includes(tile.kind)) {
      // Entity tiles: render a labeled placeholder so explicitly shared tiles appear in the viewer.
      const kindLabel = tile.kind.charAt(0).toUpperCase() + tile.kind.slice(1)
      const displayName = tile.data.name || tile.data.label || kindLabel
      document.tiles.push({ kind: 'text', ...rect, text: `[${displayName}]` })
    }
    else if (tile.kind === 'dice') {
      const lastRoll = Array.isArray(tile.data.diceHistory) ? tile.data.diceHistory.at(-1) : undefined
      document.tiles.push({ kind: 'dice', ...rect, uuid: tile.uuid, dice: lastRoll })
    }
    else if (['zone', 'pdf', 'web'].includes(tile.kind)) {
      // No safe viewer representation for these kinds — skip silently.
    }
    else omitted++
  }
  return { document, omitted, backgroundFailed }
}
