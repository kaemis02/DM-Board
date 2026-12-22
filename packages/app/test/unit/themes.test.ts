import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it, expect } from 'vitest'
import { THEME_ACCENTS, THEME_NAMES, themes } from '../../app/composables/themes'

// Every theme the switcher offers is defined and has a name in every language.
const LOCALES = ['en', 'es']

describe('themes', () => {
  it('every listed theme has a definition with the colors the app relies on', () => {
    for (const name of THEME_NAMES) {
      const colors = themes[name].colors as Record<string, string>
      for (const key of ['background', 'surface', 'primary', 'on-surface']) expect(colors[key], `${name}.${key}`).toMatch(/^#[0-9A-F]{6}$/i)
    }
  })

  it('offers the intended themes and provides each Stats background asset', () => {
    expect(THEME_NAMES).toEqual(['fantasy', 'fantasy-light'])
    for (const name of THEME_NAMES) {
      const background = THEME_ACCENTS[name].statsBgImage
      expect(background.startsWith('url(/themes/'), name).toBe(true)
      expect(background.endsWith(')'), name).toBe(true)
      const file = background.slice(5, -1)
      expect(existsSync(join(__dirname, '../../public', file)), name).toBe(true)
    }
  })

  it('every theme has a label in every supported language', () => {
    for (const locale of LOCALES) {
      const labels = JSON.parse(readFileSync(join(__dirname, `../../i18n/locales/${locale}.json`), 'utf8')).themes as Record<string, string>
      for (const name of THEME_NAMES) expect(labels[name], `${locale}: themes.${name}`).toBeTruthy()
    }
  })
})
