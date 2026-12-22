import { useTheme } from 'vuetify'
import { THEME_NAMES, DEFAULT_THEME, applyThemeCssVars, type ThemeName } from './themes'

export const THEME_COOKIE = 'dm-hero-theme'

export function isThemeName(value: string | null | undefined): value is ThemeName {
  return !!value && (THEME_NAMES as readonly string[]).includes(value)
}

/**
 * Theme preference persisted via Nuxt cookie — so the server can read it on
 * the first request and Vuetify boots straight into the right theme (no flash
 * of dark mode before hydration).
 */
export function useThemePreference() {
  const theme = useTheme()
  // 1y cookie, SameSite=Lax so cookie is sent on normal navigations
  const cookie = useCookie<ThemeName>(THEME_COOKIE, {
    default: () => DEFAULT_THEME,
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
  })

  // Migrate stale cookies from removed themes (space, classic, aquaris, night, day)
  // to the default theme so we always have a valid value.
  if (!isThemeName(cookie.value)) {
    cookie.value = DEFAULT_THEME
  }

  // Sync vuetify ↔ cookie if they diverge on first access (e.g. cookie set on
  // the server, vuetify still on its plugin default).
  if (theme.global.name.value !== cookie.value) {
    theme.global.name.value = cookie.value
  }

  // Apply all CSS vars for the initial theme — always, since dm-base.css defaults
  // are dark and Fantasy Light needs them overridden.
  if (import.meta.client) {
    applyThemeCssVars(cookie.value)
  }

  const current = computed<ThemeName>(() => {
    const name = theme.global.name.value
    return isThemeName(name) ? name : DEFAULT_THEME
  })

  function setTheme(name: ThemeName) {
    theme.global.name.value = name
    cookie.value = name
    applyThemeCssVars(name)
  }

  function reset() {
    setTheme(DEFAULT_THEME)
  }

  return {
    current,
    setTheme,
    reset,
    available: THEME_NAMES,
    defaultTheme: DEFAULT_THEME,
  }
}
