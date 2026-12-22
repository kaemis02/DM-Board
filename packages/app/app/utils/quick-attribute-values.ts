import type { StatNumberWithModifier } from '../../types/stat-template'

/** Only D&D 5e templates define the standard ability modifier formula. */
export function quickAttributeValue(value: number, hasModifier: boolean, systemKey: string | null, existing: unknown): number | StatNumberWithModifier {
  if (!hasModifier) return value
  const previous = existing && typeof existing === 'object' && 'modifier' in existing && typeof existing.modifier === 'number'
    ? existing.modifier
    : 0
  return { value, modifier: systemKey === 'dnd5e' ? Math.floor((value - 10) / 2) : previous }
}
