import type { StatPreset } from '~~/types/stat-template'
import { dnd5ePreset } from './dnd5e'
import { dnd5ePlayerPreset } from './dnd5e-player'
import { pathfinder2ePreset } from './pathfinder2e'
import { pathfinder2ePlayerPreset } from './pathfinder2e-player'
import { savageWorldsPreset, savageWorldsPlayerPreset } from './savage-worlds'
import { dsa5Preset } from './dsa5'
import { splittermondPreset } from './splittermond'
import { blankPreset } from './blank'

export const STAT_PRESETS: StatPreset[] = [
  dnd5ePreset,
  dnd5ePlayerPreset,
  pathfinder2ePreset,
  pathfinder2ePlayerPreset,
  savageWorldsPreset,
  savageWorldsPlayerPreset,
  dsa5Preset,
  splittermondPreset,
  blankPreset,
]

export function getPresetByKey(key: string): StatPreset | undefined {
  return STAT_PRESETS.find(p => p.system_key === key)
}
