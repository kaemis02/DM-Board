import { describe, expect, it } from 'vitest'
import { BOARD_PRESETS, constrainBoardRect } from '../../types/board-geometry'

describe('finite board geometry', () => {
  it('snaps and clamps a tile inside the board', () => {
    expect(constrainBoardRect({ x: 1915, y: -12, width: 249, height: 161 }, BOARD_PRESETS[0]))
      .toEqual({ x: 1680, y: 0, width: 240, height: 160 })
  })

  it('supports precise positioning and limits oversized tiles', () => {
    expect(constrainBoardRect({ x: 12.5, y: 8.5, width: 3000, height: 10 }, BOARD_PRESETS[0], false))
      .toEqual({ x: 0, y: 8.5, width: 1920, height: 40 })
  })

  it('rejects non-finite coordinates', () => {
    expect(() => constrainBoardRect({ x: NaN, y: 0, width: 100, height: 100 }, BOARD_PRESETS[0])).toThrow(RangeError)
  })
})
