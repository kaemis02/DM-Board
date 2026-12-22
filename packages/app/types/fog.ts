// Fog of war is a private GM tool. Coordinates use percentages of the map
// (x of width, y of height); brush radius is a percentage of map width.
export type FogMode = 'reveal' | 'cover'

export interface FogStroke {
  mode: FogMode
  radius: number
  points: Array<[number, number]>
}

export interface MapFog {
  base: 'covered' | 'clear'
  strokes: FogStroke[]
}

export const EMPTY_FOG: MapFog = { base: 'covered', strokes: [] }
export const FOG_MAX_STROKES = 1500
export const FOG_MAX_POINTS = 500
export const FOG_SOFT_LIMIT_BYTES = 500 * 1024
export const FOG_MAX_BYTES = 700 * 1024

const inMap = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100

export function isMapFog(value: unknown): value is MapFog {
  const fog = value as MapFog
  if (!fog || (fog.base !== 'covered' && fog.base !== 'clear') || !Array.isArray(fog.strokes)) return false
  if (fog.strokes.length > FOG_MAX_STROKES) return false
  return fog.strokes.every(stroke =>
    (stroke.mode === 'reveal' || stroke.mode === 'cover')
    && typeof stroke.radius === 'number' && Number.isFinite(stroke.radius) && stroke.radius > 0 && stroke.radius <= 50
    && Array.isArray(stroke.points) && stroke.points.length > 0 && stroke.points.length <= FOG_MAX_POINTS
    && stroke.points.every(point => Array.isArray(point) && point.length === 2 && inMap(point[0]) && inMap(point[1])),
  )
}

export const clampPercent = (value: number) => Math.min(100, Math.max(0, value))

/** Clamp otherwise valid points painted past the map edge before validation. */
export function normalizeFog<T>(value: T): T {
  const fog = value as unknown as MapFog
  if (!fog || !Array.isArray(fog.strokes)) return value
  return {
    ...fog,
    strokes: fog.strokes.map(stroke => !stroke || !Array.isArray(stroke.points)
      ? stroke
      : {
          ...stroke,
          points: stroke.points.map(point => Array.isArray(point) && point.length === 2 && typeof point[0] === 'number' && typeof point[1] === 'number'
            ? [clampPercent(point[0]), clampPercent(point[1])] as [number, number]
            : point),
        }),
  } as unknown as T
}

/** Reduce points with the Ramer-Douglas-Peucker algorithm. */
export function simplifyStroke(points: Array<[number, number]>, tolerance: number): Array<[number, number]> {
  if (points.length < 3) return points
  const [ax, ay] = points[0]!
  const [bx, by] = points.at(-1)!
  const length = Math.hypot(bx - ax, by - ay)
  let farthest = 0
  let index = 0
  for (let i = 1; i < points.length - 1; i++) {
    const [px, py] = points[i]!
    const distance = length === 0
      ? Math.hypot(px - ax, py - ay)
      : Math.abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / length
    if (distance > farthest) {
      farthest = distance
      index = i
    }
  }
  if (farthest <= tolerance) return [points[0]!, points.at(-1)!]
  return [...simplifyStroke(points.slice(0, index + 1), tolerance).slice(0, -1), ...simplifyStroke(points.slice(index), tolerance)]
}

export function fogStrokePath(stroke: FogStroke, width: number, height: number) {
  return stroke.points
    .map(([x, y], index) => `${index ? 'L' : 'M'}${(x * width / 100).toFixed(1)} ${(y * height / 100).toFixed(1)}`)
    .join(' ') + (stroke.points.length === 1 ? ' l0 0' : '')
}

export const FOG_BRUSH_SIZES = { small: 1.5, medium: 4, large: 9 } as const
export type FogBrushSize = keyof typeof FOG_BRUSH_SIZES
