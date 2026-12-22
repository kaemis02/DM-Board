<template>
  <v-app>
    <ClientOnly>
      <NavigationDrawer
        v-model="drawer"
        v-model:rail="rail"
        :has-active-campaign="hasActiveCampaign"
        :active-campaign-name="activeCampaignName"
        :is-search-active="showSearch"
        @search-click="showSearch = true"
      />
    </ClientOnly>

    <AppBar :active-campaign-name="activeCampaignName" @search-click="showSearch = true" />

    <v-main class="main-no-scroll">
      <div :class="isBoardPage ? 'content-board' : 'content-scrollable'">
        <v-container v-if="!isBoardPage" fluid>
          <NuxtPage />
        </v-container>
        <NuxtPage v-else />
      </div>
    </v-main>

    <GlobalSearch
      v-model="showSearch"
      v-model:search-query="searchQuery"
      :search-results="filteredSearchResults"
      :recents="recentItemsList"
      :pinned="pinnedItems"
      @select-result="navigateToResult"
      @remove-recent="removeRecentItem"
      @clear-recents="clearAllRecents"
    />

    <ClientOnly>
      <InternalWindowManager />
      <GlobalDiceDrawer />
      <OnboardingTutorial />
    </ClientOnly>

    <v-dialog v-model="showShortcutHelp" max-width="520">
      <v-card>
        <v-card-title class="d-flex align-center justify-space-between">
          {{ $t('shortcuts.title') }}
          <v-btn icon="mdi-close" variant="text" @click="showShortcutHelp = false" />
        </v-card-title>
        <v-card-text>
          <v-list density="compact">
            <v-list-item v-for="shortcut in shortcuts" :key="shortcut.key">
              <template #prepend><kbd>{{ shortcut.key }}</kbd></template>
              <v-list-item-title>{{ $t(shortcut.label) }}</v-list-item-title>
            </v-list-item>
          </v-list>
        </v-card-text>
      </v-card>
    </v-dialog>

    <!-- Global Snackbar -->
    <v-snackbar
      v-model="snackbarStore.show"
      :color="snackbarStore.color"
      :timeout="snackbarStore.timeout"
      location="top"
    >
      {{ snackbarStore.message }}
      <template v-if="snackbarStore.persistent" #actions>
        <v-btn variant="text" @click="snackbarStore.hide()">
          {{ $t('common.close') }}
        </v-btn>
      </template>
    </v-snackbar>

    <ClientOnly>
      <WorkspaceBar />
      <LayoutThemeSprites />
    </ClientOnly>
  </v-app>
</template>

<script setup lang="ts">
import { useLocale } from 'vuetify'
import { isAppLocale, toVuetifyLocale, type AppLocale } from '~~/types/locale'
import NavigationDrawer from '~/components/layout/NavigationDrawer.vue'
import AppBar from '~/components/layout/AppBar.vue'
import InternalWindowManager from '~/components/layout/InternalWindowManager.vue'
import GlobalDiceDrawer from '~/components/layout/GlobalDiceDrawer.vue'
import GlobalSearch from '~/components/layout/GlobalSearch.vue'
import WorkspaceBar from '~/components/layout/WorkspaceBar.vue'
import OnboardingTutorial from '~/components/shared/OnboardingTutorial.vue'

const vuetifyLocale = useLocale()
const { locale, setLocale } = useI18n()
const drawer = ref(true)
const rail = ref(true)

if (import.meta.client) {
  onMounted(() => {
    try {
      const saved = localStorage.getItem('nav-rail')
      if (saved !== null) rail.value = saved === 'true'
    }
    catch { /* ignore */ }
    // Set CSS variable for sidebar width so WorkspaceBar can use it
    updateSidebarCssVar(rail.value)
  })
  watch(rail, (val) => {
    try {
      localStorage.setItem('nav-rail', String(val))
    }
    catch { /* ignore */ }
    updateSidebarCssVar(val)
  })
}

function updateSidebarCssVar(isRail: boolean) {
  if (!import.meta.client) return
  // rail width ≈ 56px, expanded drawer ≈ 256px (Vuetify defaults)
  document.documentElement.style.setProperty('--dm-nav-width', isRail ? '56px' : '256px')
}
const showSearch = ref(false)
const showShortcutHelp = ref(false)
const shortcuts = [
  { key: 'Ctrl / ⌘ K', label: 'shortcuts.search' },
  { key: '/', label: 'shortcuts.search' },
  { key: '?', label: 'shortcuts.help' },
  { key: 'Esc', label: 'shortcuts.close' },
]
const searchQuery = ref('')
const searchResults = ref<
  Array<{
    id: number
    name: string
    type: string
    icon: string
    color: string
    path: string
    linkedEntities: string[]
    archived_at?: string | null
  }>
>([])

// Filter archived from global search unless showArchived is enabled
const entitiesStore = useEntitiesStore()
const filteredSearchResults = computed(() =>
  entitiesStore.showArchived
    ? searchResults.value
    : searchResults.value.filter(r => !r.archived_at),
)

// Stores
const campaignStore = useCampaignStore()
const snackbarStore = useSnackbarStore()
const windowManager = useWindowManager()
// Mount campaign theme watcher once — syncs per-campaign theme when active campaign changes
initCampaignThemeSync()
const notesStore = useNotesStore()
const pinboardStore = usePinboardStore()
const activeCampaignId = computed(() => campaignStore.activeCampaignIdNumber)

// Per-campaign recent items — recomputed when campaign changes
const recentItemsList = computed(() => {
  const { recentItems } = useRecentItems(activeCampaignId.value)
  return recentItems.value.map(r => ({ ...r, linkedEntities: [] }))
})

function addRecent(item: Parameters<ReturnType<typeof useRecentItems>['addRecent']>[0]) {
  useRecentItems(activeCampaignId.value).addRecent(item)
}

function removeRecentItem(item: { id: number, type: string }) {
  useRecentItems(activeCampaignId.value).removeRecent(item.id, item.type)
}

function clearAllRecents() {
  useRecentItems(activeCampaignId.value).clearRecents()
}

const pinnedItems = computed(() => {
  const typeIconMap: Record<string, { icon: string, color: string, path: string }> = {
    npc: { icon: 'mdi-account-group', color: '#5A96FF', path: '/npcs' },
    location: { icon: 'mdi-map-marker', color: '#4CAF50', path: '/locations' },
    item: { icon: 'mdi-treasure-chest', color: '#FF9800', path: '/items' },
    faction: { icon: 'mdi-shield', color: '#7B92AB', path: '/factions' },
    lore: { icon: 'mdi-book-open-variant', color: '#9B8B7A', path: '/lore' },
    player: { icon: 'mdi-account-star', color: '#A8C686', path: '/players' },
  }
  return pinboardStore.pins
    .filter(p => typeIconMap[p.type?.toLowerCase()])
    .slice(0, 6)
    .map((p) => {
      const meta = typeIconMap[p.type?.toLowerCase()]!
      const q = new URLSearchParams()
      q.set('highlight', p.id.toString())
      q.set('search', `"${p.name}"`)
      return {
        id: p.id,
        name: p.name,
        type: p.type?.charAt(0).toUpperCase() + p.type?.slice(1).toLowerCase() || p.type,
        icon: meta.icon,
        color: meta.color,
        path: `${meta.path}?${q.toString()}`,
        linkedEntities: [] as string[],
      }
    })
})

// Active campaign from store (not cookie - store is the source of truth)
const activeCampaignName = computed(() => campaignStore.currentCampaign?.name || null)
const route = useRoute()
const hasActiveCampaign = computed(() => campaignStore.hasActiveCampaign)
const isBoardPage = computed(() => /^\/dashboard\/\d+/.test(route.path))

// Language
const localeCookie = useCookie<AppLocale>('locale', {
  maxAge: 60 * 60 * 24 * 365, // 1 year
})

// Sync Vuetify locale with i18n locale fox
watch(
  locale,
  (newLocale) => {
    vuetifyLocale.current.value = toVuetifyLocale(newLocale as AppLocale)
  },
  { immediate: true },
)

// Initialize campaign and locale from cookie on mount
onMounted(() => {
  campaignStore.initFromCookie()

  // Initialize locale from cookie
  if (isAppLocale(localeCookie.value)) {
    setLocale(localeCookie.value)
  }
})

// Load notes when campaign changes (for badge in drawer)
// Only run on client to avoid SSR hydration issues with loading state
if (import.meta.client) {
  watch(
    () => campaignStore.activeCampaignId,
    (newId) => {
      if (newId) {
        notesStore.fetchNotes(Number(newId))
      }
      else {
        notesStore.clearNotes()
      }
    },
    { immediate: true },
  )
}

function getEntityPath(entityType: string, entityId: number, entityName: string): string {
  // Map entity types to their corresponding routes
  const typeMap: Record<string, string> = {
    NPC: '/npcs',
    Location: '/locations',
    Item: '/items',
    Faction: '/factions',
    Lore: '/lore',
    Session: '/sessions',
    Player: '/players',
  }
  const basePath = typeMap[entityType] || '/npcs'
  const query = new URLSearchParams()
  query.set('highlight', entityId.toString())
  // Wrap entity name in quotes for exact phrase search (prevents splitting on spaces)
  query.set('search', `"${entityName}"`)
  return `${basePath}?${query.toString()}`
}

function navigateToResult(result: (typeof searchResults.value)[0]) {
  addRecent({ id: result.id, name: result.name, type: result.type, icon: result.icon, color: result.color, path: result.path })
  const path = getEntityPath(result.type, result.id, result.name)
  navigateTo(path, { replace: false }) // Force navigation even if on same page
  showSearch.value = false
  searchQuery.value = ''
}

// Watch for AI/MCP bulk-imports: poll the import signal and, when it advances,
// show a snackbar and refresh the loaded lists + card counts ONCE. This fires
// only for external (AI) imports — the app's own create endpoints never touch
// the signal — so manual user creation does not trigger a reload.
if (import.meta.client) {
  const foldersStore = useFoldersStore()
  const { t } = useI18n()
  let lastSeq = -1

  const handleAiImport = async (action: 'import' | 'update', campaignId: number | null, total: number) => {
    const active = campaignStore.activeCampaignIdNumber
    const here = !!campaignId && active === campaignId
    const key = `aiImport.${action === 'update' ? 'updated' : 'imported'}${here ? '' : 'Other'}`
    if (here) {
      snackbarStore.success(t(key, { count: total }))
      await entitiesStore.refetchLoaded(active!)
      await foldersStore.refetchLoaded()
    }
    else {
      snackbarStore.info(t(key, { count: total }))
    }
  }

  const pollImportSignal = async () => {
    try {
      const sig = await $fetch<{ seq: number, action: 'import' | 'update' | null, campaignId: number | null, total: number }>(
        '/api/import/status',
      )
      // First poll establishes the baseline so we don't react to imports that
      // happened before the app was opened.
      if (lastSeq === -1) {
        lastSeq = sig.seq
        return
      }
      if (sig.seq > lastSeq) {
        lastSeq = sig.seq
        await handleAiImport(sig.action ?? 'import', sig.campaignId, sig.total)
      }
    }
    catch {
      // server not reachable yet / transient — try again next tick
    }
  }

  let timer: ReturnType<typeof setInterval> | undefined
  onMounted(() => {
    pollImportSignal()
    timer = setInterval(pollImportSignal, 5000)
  })
  onUnmounted(() => {
    if (timer) clearInterval(timer)
  })
}

// Keyboard Shortcuts
onMounted(() => {
  const handleKeydown = (e: KeyboardEvent) => {
    // Check if user is typing in an input field
    const target = e.target as HTMLElement
    const isTyping
      = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable

    // "/" öffnet Suche (nur wenn NICHT in Eingabefeld)
    if (e.key === '/' && !showSearch.value && !isTyping) {
      e.preventDefault()
      showSearch.value = true
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault()
      showSearch.value = true
    }
    if (e.key === '?' && !isTyping) {
      e.preventDefault()
      showShortcutHelp.value = true
    }
    // ESC closes search, then top floating window
    if (e.key === 'Escape') {
      if (showSearch.value) {
        showSearch.value = false
      }
      else {
        // Close the topmost internal floating window
        const wins = windowManager.windows.value
        if (wins.length > 0) {
          const top = [...wins].sort((a, b) => b.zIndex - a.zIndex)[0]!
          windowManager.close(top.id)
        }
      }
    }
  }

  window.addEventListener('keydown', handleKeydown)
  onUnmounted(() => {
    window.removeEventListener('keydown', handleKeydown)
  })
})

// Search implementation
watch(searchQuery, async (query) => {
  if (!query || query.trim().length === 0) {
    searchResults.value = []
    return
  }

  if (!campaignStore.activeCampaignId) {
    return
  }

  try {
    const results = await $fetch<
      Array<{
        id: number
        name: string
        description: string
        type: string
        icon: string
        color: string
        linkedEntities: string[]
      }>
    >('/api/search', {
      query: {
        q: query.trim(),
        campaignId: campaignStore.activeCampaignId,
      },
    })

    searchResults.value = results.map(r => ({
      ...r,
      path: getEntityPath(r.type, r.id, r.name),
      linkedEntities: r.linkedEntities || [],
    }))
  }
  catch (error) {
    console.error('Search failed:', error)
    searchResults.value = []
  }
})
</script>

<style>
/* Prevent body/html scrolling */
html {
  overflow: hidden !important;
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    scroll-behavior: auto !important;
    transition-duration: 0.01ms !important;
  }
}

kbd {
  display: inline-block;
  min-width: 2.5rem;
  margin-right: 12px;
  padding: 2px 6px;
  border: 1px solid rgba(var(--v-border-color), 0.4);
  border-radius: 4px;
  text-align: center;
  font-family: monospace;
  font-size: 0.8rem;
}

.v-application {
  height: 100vh;
  overflow: hidden;
  min-width: 1100px;
}

:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}

/* v-main should not scroll itself */
.main-no-scroll {
  overflow: hidden !important;
  height: calc(100vh - 64px);
}

/* Inner container scrolls - scrollbar starts below AppBar */
.content-scrollable {
  height: 100%;
  overflow-y: auto;
  overflow-x: hidden;
  /* WorkspaceBar is position:fixed at bottom; ensure last content row is visible */
  padding-bottom: 48px;
}

/* Board pages fill the full main area without padding or scroll */
.content-board {
  height: 100%;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
</style>
