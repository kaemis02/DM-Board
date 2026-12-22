import { describe, expect, it } from 'vitest'
import { quickAttributeValue } from '../../app/utils/quick-attribute-values'

describe('quick attribute values', () => {
  it('calculates D&D modifiers including negative and unusual scores', () => {
    expect(quickAttributeValue(8, true, 'dnd5e', null)).toEqual({ value: 8, modifier: -1 })
    expect(quickAttributeValue(3, true, 'dnd5e', null)).toEqual({ value: 3, modifier: -4 })
    expect(quickAttributeValue(24, true, 'dnd5e', null)).toEqual({ value: 24, modifier: 7 })
  })
  it('preserves other systems’ modifiers and permits attributes without one', () => {
    expect(quickAttributeValue(15, true, 'pathfinder2e', { value: 14, modifier: 9 })).toEqual({ value: 15, modifier: 9 })
    expect(quickAttributeValue(15, false, null, null)).toBe(15)
  })
})
