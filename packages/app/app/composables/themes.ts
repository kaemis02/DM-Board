/// <reference lib="dom" />
import type { ThemeDefinition } from 'vuetify'

/**
 * DM eBoard visual themes — Fantasy Dark + Fantasy Light.
 * Base principle: warm charcoal/bronze/aged gold for dark; cream/parchment for light.
 */

// Fantasy Dark — warm charcoal, aged gold/bronze accents; grimoire, medieval cartography, arcane
const fantasy: ThemeDefinition = {
  dark: true,
  colors: {
    'background': '#121a22',
    'surface': '#1b252e',
    'surface-variant': '#24313a',
    'on-surface-variant': '#C69A50',
    'primary': '#C69A50',
    'primary-darken-1': '#9B713A',
    'secondary': '#9B713A',
    'secondary-darken-1': '#7A5A2E',
    'accent': '#E5B65D',
    'error': '#E53935',
    'info': '#8B7B6B',
    'success': '#5A8F3A',
    'warning': '#F9A825',
    'on-background': '#E6EDF2',
    'on-surface': '#E6EDF2',
    'on-primary': '#121a22',
    'on-secondary': '#E6EDF2',
  },
  variables: {
    'md-bg': '#121a22',
    'md-surface': '#1b252e',
    'md-text': '#E6EDF2',
    'md-muted': '#8BA4B4',
    'md-border': '#334652',
    'md-primary': '#C69A50',
    'md-code-bg': '#0d141b',
    'md-quote-bg': '#17222b',
    'md-table-stripe': '#16212a',
  },
}

// Fantasy Light — cream, golden dark accents; parchment, medieval maps, daylight
const fantasyLight: ThemeDefinition = {
  dark: false,
  colors: {
    'background': '#edf3f7',
    'surface': '#f6f9fc',
    'surface-variant': '#eaf1f6',
    'on-surface-variant': '#526b7b',
    'primary': '#5b7f95',
    'primary-darken-1': '#45677d',
    'secondary': '#7896a8',
    'secondary-darken-1': '#607f93',
    'accent': '#ad872b',
    'error': '#B71C1C',
    'info': '#3a5a7a',
    'success': '#3a6a2a',
    'warning': '#c87800',
    'on-background': '#263642',
    'on-surface': '#263642',
    'on-primary': '#f7fafc',
    'on-secondary': '#f7fafc',
  },
  variables: {
    'md-bg': '#edf3f7',
    'md-surface': '#f6f9fc',
    'md-text': '#263642',
    'md-muted': '#607482',
    'md-border': '#b8cbd8',
    'md-primary': '#5b7f95',
    'md-code-bg': '#e5eef4',
    'md-quote-bg': '#eaf2f7',
    'md-table-stripe': '#eaf2f7',
  },
}

export const themes = {
  fantasy,
  'fantasy-light': fantasyLight,
} as const

export type ThemeName = keyof typeof themes

export const THEME_NAMES: ThemeName[] = ['fantasy', 'fantasy-light']

export const DEFAULT_THEME: ThemeName = 'fantasy'

/** Full CSS variable set per theme — overrides all dm-base.css vars that differ between themes */
export const THEME_ACCENTS: Record<ThemeName, {
  accent: string
  accentRgb: string
  accentStrong: string
  accentDim: string
  statsBgImage: string
  statsBgOverlay: string
  // Base layout colors (all required so Fantasy Light can flip to cream)
  bgBase: string
  bgSurface: string
  bgElevated: string
  bgInput: string
  textPrimary: string
  textSecondary: string
  textMuted: string
  textLabel: string
  borderColor: string
  border: string
  borderStrong: string
  glassBg: string
  glassBorder: string
  glassBorderHover: string
  appbarBg: string
  appbarBorder: string
  statsHeroText: string
}> = {
  'fantasy': {
    accent: '#C69A50', accentRgb: '198,154,80', accentStrong: '#E5B65D', accentDim: 'rgba(198,154,80,0.18)',
    statsBgImage: 'url(/themes/fantasy-dark/moonlit-adventurers-overlook.png)',
    statsBgOverlay: 'linear-gradient(rgba(7,15,24,0.34), rgba(7,15,24,0.34))',
    bgBase: '#121a22', bgSurface: '#1b252e', bgElevated: '#24313a', bgInput: '#0d141b',
    textPrimary: '#E6EDF2', textSecondary: 'rgba(230,237,242,0.72)',
    textMuted: 'rgba(230,237,242,0.42)', textLabel: 'rgba(230,237,242,0.76)',
    borderColor: 'rgba(198,154,80,0.50)', border: '1px solid rgba(198,154,80,0.50)',
    borderStrong: '1px solid rgba(198,154,80,0.78)',
    glassBg: 'rgba(12,21,29,0.74)', glassBorder: 'rgba(198,154,80,0.38)', glassBorderHover: 'rgba(229,182,93,0.60)',
    appbarBg: 'rgba(13,20,28,0.98)', appbarBorder: 'rgba(198,154,80,0.58)',
    statsHeroText: '#F0E8D4',
  },
  'fantasy-light': {
    accent: '#5b7f95', accentRgb: '91,127,149', accentStrong: '#ad872b', accentDim: 'rgba(91,127,149,0.12)',
    statsBgImage: 'url(/themes/fantasy-light/stats-bg-skybound.png)',
    statsBgOverlay: 'rgba(220,233,243,0.16)',
    bgBase: '#edf3f7', bgSurface: '#f6f9fc', bgElevated: '#f8fafc', bgInput: '#f8fafc',
    textPrimary: 'rgba(38,54,66,0.94)', textSecondary: 'rgba(76,99,114,0.78)',
    textMuted: 'rgba(96,116,130,0.62)', textLabel: 'rgba(58,81,96,0.82)',
    borderColor: 'rgba(91,127,149,0.30)', border: '1px solid rgba(91,127,149,0.30)',
    borderStrong: '1px solid rgba(91,127,149,0.52)',
    glassBg: 'rgba(246,249,252,0.86)', glassBorder: 'rgba(91,127,149,0.30)', glassBorderHover: 'rgba(91,127,149,0.56)',
    appbarBg: 'rgba(238,243,247,0.96)', appbarBorder: 'rgba(91,127,149,0.38)',
    statsHeroText: 'rgba(38,54,66,0.96)',
  },
}

/** Apply all dm-base.css CSS variables to :root for the given theme.
 *  Must be called whenever the active theme changes so Fantasy Light can override
 *  the dark defaults in dm-base.css (--dm-bg-surface, --dm-text-primary, etc.). */
export function applyThemeCssVars(name: ThemeName) {
  if (typeof document === 'undefined') return
  const acc = THEME_ACCENTS[name]
  const root = document.documentElement
  // Accent
  root.style.setProperty('--dm-accent', acc.accent)
  root.style.setProperty('--dm-accent-rgb', acc.accentRgb)
  root.style.setProperty('--dm-accent-strong', acc.accentStrong)
  root.style.setProperty('--dm-accent-dim', acc.accentDim)
  // Stats background
  root.style.setProperty('--dm-stats-bg-image', acc.statsBgImage)
  root.style.setProperty('--dm-stats-bg-overlay', acc.statsBgOverlay)
  // Base layout (overrides dm-base.css defaults for light themes)
  root.style.setProperty('--dm-bg-base', acc.bgBase)
  root.style.setProperty('--dm-bg-surface', acc.bgSurface)
  root.style.setProperty('--dm-bg-elevated', acc.bgElevated)
  root.style.setProperty('--dm-bg-input', acc.bgInput)
  root.style.setProperty('--dm-text-primary', acc.textPrimary)
  root.style.setProperty('--dm-text-secondary', acc.textSecondary)
  root.style.setProperty('--dm-text-muted', acc.textMuted)
  root.style.setProperty('--dm-text-label', acc.textLabel)
  root.style.setProperty('--dm-border-color', acc.borderColor)
  root.style.setProperty('--dm-border', acc.border)
  root.style.setProperty('--dm-border-strong', acc.borderStrong)
  // Glass morphism vars
  root.style.setProperty('--dm-glass-bg', acc.glassBg)
  root.style.setProperty('--dm-glass-border', acc.glassBorder)
  root.style.setProperty('--dm-glass-border-hover', acc.glassBorderHover)
  root.style.setProperty('--dm-appbar-bg', acc.appbarBg)
  root.style.setProperty('--dm-appbar-border', acc.appbarBorder)
  root.style.setProperty('--dm-stats-hero-text', acc.statsHeroText)
}

/** Preview swatch picked from each theme's primary + background for the switcher UI */
export function getThemeSwatch(name: ThemeName): { primary: string, background: string } {
  const t = themes[name]
  return {
    primary: (t.colors?.primary as string) ?? '#C69A50',
    background: (t.colors?.background as string) ?? '#17151A',
  }
}
