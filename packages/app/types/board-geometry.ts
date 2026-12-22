/** Legacy fixed presets — kept only for reference; validation now uses BOARD_MAX_DIMENSION. */
export const BOARD_PRESETS = [
  { width: 1920, height: 1080 },
  { width: 2880, height: 1620 },
  { width: 3840, height: 2160 },
  { width: 7680, height: 4320 },
  { width: 19200, height: 10800 },
] as const

/** Maximum allowed board dimension (single axis). ~20000px ÷ 20 = 1000 grid cells. */
export const BOARD_MAX_DIMENSION = 100000

/** Default board size for new boards — set to viewport size at runtime by boardSizeForViewport(). */
export const BOARD_DEFAULT_WIDTH = 1920
export const BOARD_DEFAULT_HEIGHT = 1080
/** At this zoom level the board fills the viewport exactly when boardSizeForViewport() is used. */
export const BOARD_FIT_ZOOM = 0.6
export const BOARD_GRID_SIZE = 20
export const BOARD_MIN_TILE_SIZE = 40

/** Compute a board size so that at BOARD_FIT_ZOOM it fills the viewport exactly.
 *  At zoom 1.0 the board is larger than the viewport (panning required). */
export function boardSizeForViewport(viewportWidth: number, viewportHeight: number): { width: number, height: number } {
  const w = Math.ceil(viewportWidth / BOARD_FIT_ZOOM / BOARD_GRID_SIZE) * BOARD_GRID_SIZE
  const h = Math.ceil(viewportHeight / BOARD_FIT_ZOOM / BOARD_GRID_SIZE) * BOARD_GRID_SIZE
  return {
    width: Math.min(w, BOARD_MAX_DIMENSION),
    height: Math.min(h, BOARD_MAX_DIMENSION),
  }
}

export interface BoardRect { x: number, y: number, width: number, height: number }
export interface BoardSize { width: number, height: number }

/** Clamp a tile inside a board, optionally snapping its edges to the grid. */
export function constrainBoardRect(rect: BoardRect, board: BoardSize, snap = true): BoardRect {
  if (![rect.x, rect.y, rect.width, rect.height, board.width, board.height].every(Number.isFinite)
    || board.width < BOARD_MIN_TILE_SIZE || board.height < BOARD_MIN_TILE_SIZE) {
    throw new RangeError('Invalid board geometry')
  }
  const quantize = (value: number) => snap ? Math.round(value / BOARD_GRID_SIZE) * BOARD_GRID_SIZE : value
  const width = Math.min(board.width, Math.max(BOARD_MIN_TILE_SIZE, quantize(rect.width)))
  const height = Math.min(board.height, Math.max(BOARD_MIN_TILE_SIZE, quantize(rect.height)))
  return {
    x: Math.max(0, Math.min(board.width - width, quantize(rect.x))),
    y: Math.max(0, Math.min(board.height - height, quantize(rect.y))),
    width,
    height,
  }
}
