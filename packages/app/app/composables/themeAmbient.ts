import type { ThemeName } from './themes'

/**
 * Per-theme dashboard ambience. Each theme gets a subtle background animation
 * that fits its mood. All ambience is purely decorative, behind the content,
 * and gated on the "Spielereien" toggle + prefers-reduced-motion.
 */
export type AmbientMode = 'rise' | 'drift' | 'fall' | 'twinkle' | 'firefly' | 'streak' | 'notes'

export interface AmbientConfig {
  /** How the particles move. */
  mode: AmbientMode
  /** Particle colours, picked at random per particle. */
  colors: string[]
  /** How many particles. */
  count: number
  /** Particle size range, px. */
  sizeMin: number
  sizeMax: number
  /** Animation cycle range, seconds. */
  durationMin: number
  durationMax: number
  /** Soft glow halo around each particle. */
  glow?: boolean
}

export const THEME_AMBIENT: Partial<Record<ThemeName, AmbientConfig>> = {
  // Fantasy Dark — floating golden orbs, runic sparks
  'fantasy': { mode: 'rise', colors: ['#c9a84c', '#e8c56b', '#a88830', '#f0d070'], count: 20, sizeMin: 2, sizeMax: 5, durationMin: 10, durationMax: 20, glow: true },
  // Fantasy Light — cool sky motes with a restrained gold accent
  'fantasy-light': { mode: 'drift', colors: ['#7fa6bd', '#5b7f95', '#b9d1df', '#ad872b'], count: 14, sizeMin: 2, sizeMax: 4, durationMin: 12, durationMax: 24 },
}
