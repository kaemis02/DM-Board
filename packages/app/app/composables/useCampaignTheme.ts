import { isThemeName, useThemePreference } from './useThemePreference'
import type { ThemeName } from './themes'

/**
 * Syncs the active campaign's theme preference with Vuetify.
 *
 * Call `initCampaignThemeSync()` ONCE in app.vue to start watching the campaign.
 * Call `useCampaignTheme()` anywhere to read and change the current theme.
 */

async function loadCampaignTheme(campaignId: number, themePreference: ReturnType<typeof useThemePreference>) {
  try {
    const { theme } = await $fetch<{ theme: string | null }>(`/api/campaigns/${campaignId}/theme`)
    if (theme && isThemeName(theme)) {
      themePreference.setTheme(theme as ThemeName)
    }
  }
  catch {
    // Non-critical — keep current theme on error
  }
}

/** Mount once in app.vue. Sets up the campaign change watcher. */
export function initCampaignThemeSync() {
  const campaignStore = useCampaignStore()
  const themePreference = useThemePreference()

  if (import.meta.client) {
    watch(
      () => campaignStore.activeCampaignId,
      (newId) => {
        if (newId) loadCampaignTheme(Number(newId), themePreference)
      },
      { immediate: true },
    )
  }
}

/** Use anywhere to read the current theme or change it (saves per-campaign + global cookie). */
export function useCampaignTheme() {
  const campaignStore = useCampaignStore()
  const themePreference = useThemePreference()

  async function setTheme(theme: ThemeName) {
    themePreference.setTheme(theme)
    const id = campaignStore.activeCampaignIdNumber
    if (!id) return
    try {
      await $fetch(`/api/campaigns/${id}/theme`, { method: 'PUT', body: { theme } })
    }
    catch {
      // Non-critical — global cookie already updated
    }
  }

  return {
    current: themePreference.current,
    available: themePreference.available,
    defaultTheme: themePreference.defaultTheme,
    setTheme,
    reset: themePreference.reset,
  }
}
