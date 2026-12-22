<template>
  <div class="stats-page">
    <!-- Full-viewport background from theme / custom wallpaper -->
    <div class="stats-bg-layer" :class="{ 'stats-bg-layer--bare': !activeCampaignId }">
      <img
        v-if="activeCampaignId"
        :src="customBgUrl || undefined"
        class="stats-bg-img"
        :class="{ 'stats-bg-img--loaded': !!customBgUrl }"
        alt=""
        aria-hidden="true"
      />
    </div>
    <div class="stats-bg-vignette" :class="{ 'stats-bg-vignette--bare': !activeCampaignId }" />

    <input ref="bgFileInput" type="file" accept="image/*" style="display:none" @change="onBgFileSelected" />

    <ClientOnly>
      <SharedDashboardAmbient />
    </ClientOnly>

    <!-- ── HERO (full-viewport width, outside content container) ── -->
    <div v-if="activeCampaignId" class="stats-hero">
      <div class="stats-hero-center">
        <div class="stats-campaign-label">{{ $t('app.subtitle') }}</div>
        <h1 class="stats-campaign-title">{{ campaignName }}</h1>
        <div class="stats-hero-meta">
          <span v-if="campaignDescription" class="meta-desc">{{ campaignDescription }}</span>
          <span v-else-if="currentThemeLabel" class="meta-tag">{{ currentThemeLabel }}</span>
        </div>
      </div>
      <div class="stats-hero-actions">
        <v-btn
          v-if="editMode"
          variant="outlined"
          size="small"
          prepend-icon="mdi-image-outline"
          class="stats-action-btn mr-2"
          :loading="bgUploading"
          @click="bgFileInput?.click()"
        >{{ $t('stats.changeBackground') }}</v-btn>
        <v-btn
          v-if="editMode && customBgUrl"
          variant="text"
          size="small"
          icon="mdi-image-remove"
          class="stats-action-btn mr-2"
          :title="$t('stats.resetBackground')"
          @click="clearCustomBg"
        />
        <v-btn
          :color="editMode ? 'primary' : undefined"
          :variant="editMode ? 'flat' : 'outlined'"
          :prepend-icon="editMode ? 'mdi-check' : 'mdi-pencil-outline'"
          size="small"
          class="stats-action-btn"
          @click="toggleEditMode"
        >{{ editMode ? $t('common.done') : $t('common.edit') }}</v-btn>
      </div>
    </div>

    <div class="stats-content">
      <!-- ── NO CAMPAIGN ─────────────────────────────────── -->
      <div v-if="!activeCampaignId" class="stats-no-campaign">
        <v-icon icon="mdi-sword-cross" size="64" class="mb-4" color="primary" />
        <h2 class="stats-title mb-4">{{ $t('dashboard.noCampaign.title') }}</h2>
        <p class="stats-subtitle mb-6">{{ $t('dashboard.noCampaign.description') }}</p>
        <v-btn color="primary" size="large" to="/campaigns" prepend-icon="mdi-arrow-right">
          {{ $t('dashboard.noCampaign.button') }}
        </v-btn>
      </div>

      <div v-else>

        <!-- ── ORNAMENT (between hero title and STATS) ──── -->
        <div class="stats-hero-divider" aria-hidden="true">
          <span class="stats-hero-divider__ornament">✦</span>
        </div>

        <!-- ── QUICK STATS STRIP ───────────────────────── -->
        <h2 class="stats-section-title">{{ $t('stats.hero.stats') }}</h2>
        <div class="stats-quick-strip">
          <div v-for="stat in quickStats" :key="stat.id" class="stats-quick-item">
            <span class="quick-val">{{ stat.value }}</span>
            <span class="quick-lbl">{{ stat.label }}</span>
          </div>
        </div>

        <!-- ── WORLD SECTION (Categories) ────────────────── -->
        <div class="stats-section">
          <h2 class="stats-section-title">{{ $t('dashboard.categories.title') }}</h2>
          <div class="stats-world-grid">
            <NuxtLink
              v-for="entity in worldEntities"
              :key="entity.type"
              :to="entity.to"
              class="world-entity-card"
            >
              <div class="world-entity-icon-wrap">
                <v-icon :icon="entity.icon" size="22" />
              </div>
              <div class="world-entity-count">{{ entity.count }}</div>
              <div class="world-entity-label">{{ entity.label }}</div>
            </NuxtLink>
          </div>
        </div>

        <!-- ── MAPS (if any) ─────────────────────────── -->
        <div v-if="maps.length > 0" class="stats-section">
          <DashboardMapsWidget :maps="maps" />
        </div>

        <!-- ── EDIT MODE WIDGETS ───────────────────────── -->
        <div v-if="editMode" class="stats-section">
          <div class="stats-edit-hint mb-3">
            <v-icon icon="mdi-information-outline" size="16" />
            <span>{{ $t('stats.editModeHint') }}</span>
          </div>
          <ClientOnly>
            <VueDraggable v-model="statsWidgets" item-key="id" handle=".widget-drag-handle" class="stats-widgets-grid" @end="saveWidgetOrder">
              <template #item="{ element: widget }">
                <div class="stats-widget" :class="{ 'stats-widget--wide': widget.cols >= 6 }">
                  <div class="widget-edit-wrapper" :class="{ 'widget-hidden': !widget.visible }">
                    <div class="widget-edit-toolbar">
                      <v-icon class="widget-drag-handle" icon="mdi-drag" size="20" />
                      <span class="text-caption font-weight-medium flex-grow-1 ml-1">{{ $t(`stats.widgets.${widget.id}`) }}</span>
                      <v-btn
                        :icon="widget.visible ? 'mdi-eye' : 'mdi-eye-off'"
                        :color="widget.visible ? 'primary' : undefined"
                        variant="text"
                        density="compact"
                        size="small"
                        @click="toggleWidgetVisibility(widget.id)"
                      />
                    </div>
                    <div v-if="widget.visible" class="widget-edit-preview pa-3">
                      <v-icon :icon="widgetIcons[widget.id] || 'mdi-widgets-outline'" size="24" class="mr-2" color="medium-emphasis" />
                      <span class="text-body-2 text-medium-emphasis">{{ $t(`stats.widgets.${widget.id}`) }}</span>
                    </div>
                  </div>
                </div>
              </template>
            </VueDraggable>
          </ClientOnly>
        </div>

        <!-- ── CALENDAR WIDGET ─────────────────────────── -->
        <div v-if="isWidgetVisible('calendar') && !editMode" class="stats-section">
          <h2 class="stats-section-title">{{ $t('stats.widgets.calendar') }}</h2>
          <div class="stats-widget-glass">
            <DashboardCalendarWidget :calendar="calendarWidgetData" :loading="inGameCalendar.loading.value" />
          </div>
        </div>

        <!-- ── NOTES WIDGET ───────────────────────────── -->
        <div v-if="isWidgetVisible('notes') && !editMode" class="stats-section">
          <h2 class="stats-section-title">{{ $t('stats.widgets.notes') }}</h2>
          <div class="stats-widget-glass">
            <DashboardNotesWidget :notes="notesStore.notes" :pending-count="notesStore.pendingCount" />
          </div>
        </div>

        <!-- ── PINNED WIDGET ──────────────────────────── -->
        <div v-if="isWidgetVisible('pinned') && !editMode" class="stats-section">
          <h2 class="stats-section-title">{{ $t('stats.widgets.pinned') }}</h2>
          <div class="stats-widget-glass">
            <DashboardPinboardWidget :pins="pinboardStore.pins" @open-entity="onOpenPinnedEntity" />
          </div>
        </div>

      </div>
    </div>

    <SharedEntityPreviewDialog
      v-model="showEntityPreview"
      :entity-id="previewEntityId"
      :entity-type="previewEntityType"
    />
  </div>
</template>

<script setup lang="ts">
import VueDraggable from 'vuedraggable'
import type { CampaignMap } from '~~/types/map'
import type { EntityPreviewType } from '../components/shared/EntityPreviewDialog.vue'
import type { PinboardItem } from '~~/types/pinboard'

const bgFileInput = ref<HTMLInputElement | null>(null)
const customBgUrl = ref<string | null>(null)
const bgUploading = ref(false)

interface Session {
  id: number
  title: string
  date: string | null
  summary: string | null
  duration_minutes: number | null
  in_game_year_start: number | null
  in_game_month_start: number | null
  in_game_day_start: number | null
  in_game_year_end: number | null
  in_game_month_end: number | null
  in_game_day_end: number | null
  linked_board_uuid: string | null
  linked_board_name: string | null
  linked_encounter_id: number | null
  linked_encounter_name: string | null
}

const router = useRouter()
const { t } = useI18n()
const campaignStore = useCampaignStore()
const entitiesStore = useEntitiesStore()
const notesStore = useNotesStore()
const pinboardStore = usePinboardStore()
const inGameCalendar = useInGameCalendar()
const statsLayout = useStatsLayout(computed(() => campaignStore.activeCampaignIdNumber))
const statsWidgets = statsLayout.layout
const editMode = ref(false)
const widgetIcons: Record<string, string> = {
  'calendar': 'mdi-calendar',
  'notes': 'mdi-notebook-outline',
  'pinned': 'mdi-pin-outline',
}

const activeCampaignId = computed(() => campaignStore.activeCampaignId)
const activeCampaignNameCookie = useCookie('activeCampaignName')

useHead({ title: () => `${t('nav.dashboard')} · ${t('app.title')}` })

const sessions = ref<Session[]>([])
const maps = ref<CampaignMap[]>([])
const encounterCount = ref(0)
const boardCount = ref(0)

const showEntityPreview = ref(false)
const previewEntityId = ref<number | null>(null)
const previewEntityType = ref<EntityPreviewType>('npc')

// Computed helpers
const campaignName = computed(() =>
  campaignStore.currentCampaign?.name || activeCampaignNameCookie.value || t('app.welcome'),
)

const campaignDescription = computed(() =>
  campaignStore.currentCampaign?.description || '',
)

const totalPlaytimeMinutes = computed(() =>
  sessions.value.reduce((sum, s) => sum + (s.duration_minutes || 0), 0),
)
const sessionCount = computed(() => sessions.value.length)
const totalEntities = computed(() =>
  entitiesStore.npcs.length
  + entitiesStore.locations.length
  + entitiesStore.items.length
  + entitiesStore.factions.length
  + entitiesStore.lore.length
  + entitiesStore.players.length,
)
const playerCount = computed(() => entitiesStore.players.length)

const formattedPlaytime = computed(() => {
  const h = Math.floor(totalPlaytimeMinutes.value / 60)
  const m = totalPlaytimeMinutes.value % 60
  if (h === 0) return `${m}min`
  return m > 0 ? `${h}h ${m}min` : `${h}h`
})

const currentThemeLabel = computed(() => {
  try {
    const cookie = useCookie('dm-hero-theme').value
    if (cookie === 'fantasy') return 'Fantasy Dark'
    if (cookie === 'fantasy-light') return 'Fantasy Light'
    return null
  }
  catch { return null }
})

const quickStats = computed(() => [
  { id: 'sessions', value: sessionCount.value, label: t('stats.hero.sessions') },
  { id: 'playtime', value: formattedPlaytime.value || '0h', label: t('stats.hero.playtime') },
  { id: 'entities', value: totalEntities.value, label: t('stats.hero.entities') },
  { id: 'dashboards', value: boardCount.value, label: t('stats.hero.dashboards') },
])

const worldEntities = computed(() => [
  { type: 'npc', label: t('categories.npcs.title'), icon: 'mdi-account-group', count: entitiesStore.npcs.length, to: '/npcs' },
  { type: 'location', label: t('categories.locations.title'), icon: 'mdi-map-marker', count: entitiesStore.locations.length, to: '/locations' },
  { type: 'item', label: t('categories.items.title'), icon: 'mdi-sword', count: entitiesStore.items.length, to: '/items' },
  { type: 'faction', label: t('categories.factions.title'), icon: 'mdi-shield-half-full', count: entitiesStore.factions.length, to: '/factions' },
  { type: 'lore', label: t('categories.lore.title'), icon: 'mdi-book-open-variant', count: entitiesStore.lore.length, to: '/lore' },
  { type: 'player', label: t('categories.players.title'), icon: 'mdi-account-star', count: entitiesStore.players.length, to: '/players' },
  { type: 'session', label: t('categories.sessions.title'), icon: 'mdi-clock-outline', count: sessionCount.value, to: '/sessions' },
  { type: 'encounter', label: t('encounters.title'), icon: 'mdi-sword-cross', count: encounterCount.value, to: '/encounters' },
])

const calendarWidgetData = computed(() => {
  const data = inGameCalendar.calendarData.value
  if (!data || !data.months.length) return null
  const month = data.months[data.config.current_month - 1]
  return {
    currentDay: data.config.current_day,
    currentMonth: data.config.current_month,
    currentMonthName: month?.name || `Month ${data.config.current_month}`,
    currentYear: data.config.current_year,
    eraName: data.config.era_name || '',
  }
})

const nextSession = computed(() => {
  const today = new Date().toISOString().slice(0, 10)
  const upcoming = sessions.value.filter(s => s.date && s.date >= today).sort((a, b) => (a.date! < b.date! ? -1 : 1))
  if (upcoming.length) return upcoming[0]
  const withDate = sessions.value.filter(s => s.date).sort((a, b) => (a.date! > b.date! ? -1 : 1))
  return withDate[0] ?? null
})

const daysUntilNextSession = computed(() => {
  if (!nextSession.value?.date) return '-'
  const today = new Date()
  const target = new Date(nextSession.value.date)
  const diff = Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
  return diff >= 0 ? diff : '-'
})

const visibleStatsWidgets = computed(() => statsLayout.layout.value.filter(w => w.visible))

function isWidgetVisible(id: string): boolean {
  const widget = statsWidgets.value.find(w => w.id === id)
  return widget ? widget.visible : true
}

async function fetchDashboardData() {
  if (!activeCampaignId.value) return
  const campaignId = Number(activeCampaignId.value)
  await Promise.all([
    entitiesStore.fetchNPCs(campaignId),
    entitiesStore.fetchLocations(campaignId),
    entitiesStore.fetchItems(campaignId),
    entitiesStore.fetchFactions(campaignId),
    entitiesStore.fetchLore(campaignId),
    entitiesStore.fetchPlayers(campaignId),
    notesStore.fetchNotes(campaignId),
    pinboardStore.fetchPins(campaignId),
    fetchSessions(campaignId),
    fetchMaps(campaignId),
    fetchEncounterCount(campaignId),
    fetchBoardCount(campaignId),
    inGameCalendar.loadCalendar(),
  ])
}

async function fetchSessions(campaignId: number) {
  try {
    sessions.value = await $fetch<Session[]>('/api/sessions', { query: { campaignId } })
  }
  catch { sessions.value = [] }
}

async function fetchMaps(campaignId: number) {
  try {
    maps.value = await $fetch<CampaignMap[]>('/api/maps', { query: { campaignId } })
  }
  catch { maps.value = [] }
}

async function fetchEncounterCount(campaignId: number) {
  try {
    const res = await $fetch<Array<unknown>>('/api/encounters', { query: { campaignId } })
    encounterCount.value = Array.isArray(res) ? res.length : 0
  }
  catch { encounterCount.value = 0 }
}

async function fetchBoardCount(campaignId: number) {
  try {
    const res = await $fetch<{ boards?: Array<unknown>, folders?: Array<unknown> }>(`/api/campaigns/${campaignId}/dashboard`)
    const boards = res?.boards
    boardCount.value = Array.isArray(boards) ? boards.length : 0
  }
  catch { boardCount.value = 0 }
}

async function toggleWidgetVisibility(id: string) {
  const widget = statsWidgets.value.find(w => w.id === id)
  if (widget) {
    widget.visible = !widget.visible
    await statsLayout.save(statsWidgets.value.map(w => ({ ...w })))
  }
}

async function saveWidgetOrder() {
  await statsLayout.save(statsWidgets.value.map(w => ({ ...w })))
}

function toggleEditMode() {
  editMode.value = !editMode.value
}

function onOpenPinnedEntity(pin: PinboardItem) {
  previewEntityId.value = pin.id
  previewEntityType.value = pin.type as EntityPreviewType
  showEntityPreview.value = true
}

async function startSession(session: Session) {
  const sessionTimer = useSessionTimer()
  sessionTimer.start(session.id)

  if (session.linked_board_uuid) {
    // linked_board_uuid is a UUID string; resolve numeric board ID before navigating
    try {
      const dash = await $fetch<{ boards: Array<{ id: number, uuid: string }> }>(`/api/campaigns/${activeCampaignId.value}/dashboard`)
      const board = (dash.boards || []).find(b => b.uuid === session.linked_board_uuid)
      router.push(board ? `/dashboard/${board.id}` : '/dashboard')
    }
    catch { router.push('/dashboard') }
  }
  else {
    router.push('/dashboard')
  }
}

async function fetchCustomBg(campaignId: number | string) {
  try {
    const res = await $fetch<{ assetUrl: string | null }>(`/api/campaigns/${campaignId}/stats-bg`)
    customBgUrl.value = res.assetUrl || null
  }
  catch { customBgUrl.value = null }
}

async function onBgFileSelected(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file || !activeCampaignId.value) return
  bgUploading.value = true
  try {
    const form = new FormData()
    form.append('image', file)
    const res = await $fetch<{ uuid: string, storage_key: string }>(`/api/campaigns/${activeCampaignId.value}/dashboard/assets`, { method: 'POST', body: form })
    const assetUrl = `/uploads/${res.storage_key}`
    await $fetch(`/api/campaigns/${activeCampaignId.value}/stats-bg`, { method: 'PUT', body: { assetUrl } })
    customBgUrl.value = assetUrl
  }
  catch (err) { console.error('Failed to upload background:', err) }
  finally {
    bgUploading.value = false
    if (bgFileInput.value) bgFileInput.value.value = ''
  }
}

async function clearCustomBg() {
  if (!activeCampaignId.value) return
  await $fetch(`/api/campaigns/${activeCampaignId.value}/stats-bg`, { method: 'PUT', body: { assetUrl: null } })
  customBgUrl.value = null
}

onMounted(() => {
  campaignStore.initFromCookie()
  statsLayout.load()
  if (activeCampaignId.value) {
    fetchDashboardData()
    fetchCustomBg(activeCampaignId.value)
  }
})

watch(activeCampaignId, (newId) => {
  if (newId) {
    statsLayout.load()
    fetchDashboardData()
    fetchCustomBg(newId)
  }
})
</script>

<style scoped>
/* ── PAGE SHELL ────────────────────────────────────────── */
.stats-page {
  position: relative;
  min-height: 100vh;
  background: var(--dm-bg-base, #12121f);
  isolation: isolate;
  overflow-x: hidden;
}

/* ── BACKGROUND ────────────────────────────────────────── */
.stats-bg-layer {
  position: fixed;
  inset: 0;
  z-index: 0;
  background-image: var(--dm-stats-bg-image, radial-gradient(ellipse at top, #1a1a2e 0%, #12121f 100%));
  background-size: cover;
  background-position: center 30%;
  pointer-events: none;
  overflow: hidden;
  contain: paint;
}
/* No campaign: show only a subtle gradient, no theme wallpaper */
.stats-bg-layer--bare {
  background-image: radial-gradient(ellipse at top, var(--dm-bg-elevated) 0%, var(--dm-bg-base) 100%) !important;
}
.stats-bg-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 30%;
  filter: brightness(0.78) saturate(1.1);
  opacity: 0;
  visibility: hidden;
  backface-visibility: hidden;
  transform: translateZ(0);
}
.stats-bg-img--loaded {
  opacity: 1;
  visibility: visible;
}
:global(.v-theme--fantasy-light .stats-bg-img) {
  filter: saturate(1.05) brightness(0.92);
}
/* Fantasy Light: very subtle bottom vignette — image stays visible */
:global(.v-theme--fantasy-light .stats-bg-vignette) {
  background: linear-gradient(
    to bottom,
    rgba(245,240,232,0.00) 0%,
    rgba(220,233,243,0.16) 60%,
    rgba(199,218,233,0.34) 100%
  ) !important;
}
:global(.v-theme--fantasy-light .stats-bg-vignette--bare) {
  background: rgba(220, 233, 243, 0.42) !important;
}
.stats-bg-vignette {
  position: fixed;
  inset: 0;
  z-index: 0;
  /* Directional: transparent at top so the image breathes; darkens at bottom for text legibility */
  background: linear-gradient(
    to bottom,
    rgba(5,4,8,0.00) 0%,
    rgba(5,4,8,0.08) 50%,
    rgba(5,4,8,0.42) 100%
  );
  pointer-events: none;
  contain: paint;
}
.stats-bg-vignette--bare {
  background: rgba(0, 0, 0, 0.18) !important;
}

/* ── CONTENT LAYER ─────────────────────────────────────── */
.stats-content {
  position: relative;
  z-index: 2;
  max-width: 1400px;
  margin: 0 auto;
  padding: 0 24px 80px;
}

/* ── HERO HEADER ── */
.stats-hero {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: center;
  width: 100%;
  padding: 36px 48px 28px 48px;
  gap: 16px;
  box-sizing: border-box;
}
.stats-hero-center {
  text-align: left;
  min-width: 0;
}
.stats-hero-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  flex-wrap: wrap;
}
.stats-campaign-label {
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.15em;
  text-transform: uppercase;
  color: var(--dm-accent, #c9a84c);
  opacity: 0.85;
  margin-bottom: 4px;
}
.stats-campaign-title {
  font-family: 'Cinzel Decorative', 'Cinzel', Georgia, serif;
  font-size: clamp(20px, 3vw, 42px);
  font-weight: 700;
  color: var(--dm-stats-hero-text, rgba(240,235,215,0.95));
  text-shadow: 0 2px 20px rgba(0,0,0,0.4);
  margin: 0 0 10px;
  line-height: 1.15;
}
.stats-hero-meta {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 12px;
  color: var(--dm-text-secondary, rgba(200,210,255,0.6));
}
.meta-tag {
  background: var(--dm-accent-dim, rgba(201,168,76,0.12));
  color: var(--dm-accent, #c9a84c);
  border: 1px solid var(--dm-glass-border, rgba(201,168,76,0.14));
  border-radius: 20px;
  padding: 2px 10px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.meta-sep { opacity: 0.4; }
.meta-desc {
  font-size: 0.85rem;
  color: var(--dm-stats-hero-text, rgba(240,235,215,0.95));
  opacity: 0.75;
  font-style: italic;
  max-width: 36ch;
  text-align: center;
}
.stats-action-btn { backdrop-filter: blur(8px); }

/* ── HERO DIVIDER — small left-aligned ornament before STATS ── */
.stats-hero-divider {
  margin: 2px 0 14px;
  line-height: 1;
}
.stats-hero-divider__ornament {
  font-size: 9px;
  color: rgba(var(--dm-accent-rgb), 0.60);
  letter-spacing: 0.1em;
  line-height: 1;
}

/* ── QUICK STATS STRIP ─────────────────────────────────── */
.stats-quick-strip {
  display: flex;
  gap: 10px;
  margin-bottom: 28px;
}
.stats-quick-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 14px 8px;
  background: var(--dm-glass-bg, rgba(23,20,20,0.72));
  /* Keep the card on a stable composited surface. Backdrop filters combined
     with the animated background can briefly reveal the wallpaper through it. */
  backdrop-filter: none;
  border: 1px solid var(--dm-glass-border, rgba(198,154,80,0.38));
  border-radius: 10px;
  gap: 4px;
  box-shadow: 0 2px 6px rgba(0,0,0,0.25);
  transition: border-color 0.2s, box-shadow 0.2s;
}
.stats-quick-item:hover {
  border-color: var(--dm-glass-border-hover, rgba(229,182,93,0.60));
  box-shadow: 0 4px 14px rgba(0,0,0,0.32);
}
.quick-val {
  font-family: 'Cinzel', Georgia, serif;
  font-size: 26px;
  font-weight: 700;
  color: var(--dm-accent, #c9a84c);
  line-height: 1;
}
.quick-lbl {
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.10em;
  text-transform: uppercase;
  color: var(--dm-text-secondary, rgba(200,210,255,0.6));
}

/* ── SECTION CHROME ────────────────────────────────────── */
.stats-section {
  margin-bottom: 32px;
}
.stats-section--compact {
  margin-bottom: 20px;
}
.stats-section-title {
  display: flex;
  align-items: center;
  gap: 10px;
  font-family: 'Cinzel', Georgia, serif;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--dm-accent, #C69A50);
  text-shadow: 0 1px 4px rgba(0,0,0,0.70), 0 0 12px rgba(0,0,0,0.40);
  margin: 0 0 14px;
  white-space: nowrap;
}
.stats-section-title::before,
.stats-section-title::after {
  content: '';
  flex: 1;
  height: 1px;
  background: linear-gradient(to right, rgba(var(--dm-accent-rgb), 0.55), transparent);
}
.stats-section-title::before {
  display: none;
}
.stats-section-title::after {
  background: linear-gradient(to right, rgba(var(--dm-accent-rgb), 0.55), transparent);
}

/* ── WORLD ENTITY GRID ─────────────────────────────────── */
.stats-world-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}
.world-entity-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  padding: 20px;
  background: var(--dm-glass-bg, rgba(23,20,20,0.72));
  border: 1px solid var(--dm-glass-border, rgba(198,154,80,0.38));
  border-radius: 10px;
  backdrop-filter: none;
  text-decoration: none;
  transition: border-color 0.2s, transform 0.15s, box-shadow 0.2s;
  cursor: pointer;
  position: relative;
  overflow: hidden;
  box-shadow: 0 2px 8px rgba(0,0,0,0.25);
}
.world-entity-card::before {
  content: '';
  position: absolute;
  top: 0; left: 0; right: 0;
  height: 2px;
  background: linear-gradient(90deg, transparent, var(--dm-accent, #c9a84c) 50%, transparent);
  opacity: 0;
  transition: opacity 0.2s;
}
.world-entity-card::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(135deg, var(--dm-accent, #C69A50) 0%, transparent 45%);
  opacity: 0.06;
  pointer-events: none;
}
.world-entity-card:hover {
  border-color: var(--dm-glass-border-hover, rgba(201,168,76,0.60));
  transform: translateY(-2px);
  box-shadow: 0 6px 20px rgba(0,0,0,0.30);
}
.world-entity-card:hover::before { opacity: 1; }
.world-entity-icon-wrap {
  color: var(--dm-accent, #c9a84c);
  opacity: 0.75;
  margin-bottom: 10px;
}
.world-entity-count {
  font-family: 'Cinzel', Georgia, serif;
  font-size: 38px;
  font-weight: 700;
  color: var(--dm-accent, #c9a84c);
  line-height: 1;
  margin-bottom: 6px;
}
.world-entity-label {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.10em;
  text-transform: uppercase;
  color: var(--dm-text-primary, rgba(255,255,255,0.92));
}

/* ── SUMMARY WIDGET GRID ───────────────────────────────── */
.stats-summary-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}
.stats-summary-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 20px 12px;
  background: var(--dm-glass-bg, rgba(10,12,28,0.78));
  border: 1px solid var(--dm-glass-border, rgba(201,168,76,0.14));
  border-radius: 10px;
  backdrop-filter: blur(10px);
  gap: 6px;
}
.summary-icon {
  color: var(--dm-accent, #c9a84c) !important;
  opacity: 0.75;
}
.summary-val {
  font-family: 'Cinzel', Georgia, serif;
  font-size: 28px;
  font-weight: 700;
  color: var(--dm-accent, #c9a84c);
  line-height: 1;
}
.summary-lbl {
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.10em;
  text-transform: uppercase;
  color: var(--dm-text-secondary, rgba(200,210,255,0.6));
  text-align: center;
}

/* ── TOOLS GRID ────────────────────────────────────────── */
.stats-tools-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}
.tool-card {
  display: flex;
  flex-direction: column;
  padding: 22px 20px;
  background: var(--dm-glass-bg, rgba(10,12,28,0.78));
  border: 1px solid var(--dm-glass-border, rgba(201,168,76,0.14));
  border-radius: 10px;
  backdrop-filter: blur(12px);
  text-decoration: none;
  transition: border-color 0.2s, transform 0.15s, box-shadow 0.2s;
  cursor: pointer;
  position: relative;
  overflow: hidden;
}
.tool-card::before {
  content: '';
  position: absolute;
  top: 0; left: 0; right: 0;
  height: 2px;
  background: linear-gradient(90deg, transparent, var(--dm-accent, #c9a84c) 50%, transparent);
  opacity: 0;
  transition: opacity 0.2s;
}
.tool-card:hover {
  border-color: var(--dm-glass-border-hover, rgba(201,168,76,0.35));
  transform: translateY(-3px);
  box-shadow: 0 10px 30px rgba(0,0,0,0.35);
}
.tool-card:hover::before { opacity: 1; }
.tool-icon {
  color: var(--dm-accent, #c9a84c) !important;
  margin-bottom: 12px;
  opacity: 0.85;
}
.tool-title {
  font-family: 'Cinzel', Georgia, serif;
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--dm-accent, #c9a84c);
  margin-bottom: 5px;
}
.tool-desc {
  font-size: 12px;
  color: var(--dm-text-secondary, rgba(200,210,255,0.6));
  line-height: 1.4;
}
.tool-badge {
  position: absolute;
  top: 12px; right: 14px;
  background: var(--dm-accent, #c9a84c);
  color: var(--dm-bg-base, #12121f);
  font-size: 11px;
  font-weight: 700;
  border-radius: 10px;
  padding: 2px 7px;
  min-width: 20px;
  text-align: center;
}

/* ── WIDGET GLASS WRAPPER (view mode) ─────────────────── */
.stats-widget-glass {
  background: var(--dm-glass-bg, rgba(23,20,20,0.72));
  border: 1px solid var(--dm-glass-border, rgba(198,154,80,0.38));
  border-radius: 10px;
  backdrop-filter: blur(10px);
  overflow: hidden;
  box-shadow: 0 2px 10px rgba(0,0,0,0.25);
}

/* ── GLASS CARDS (for Vuetify cards used in edit mode) ─── */
.dm-glass-card {
  background: var(--dm-glass-bg, rgba(10,12,28,0.78));
  border: 1px solid var(--dm-glass-border, rgba(201,168,76,0.14));
  border-radius: 8px;
  backdrop-filter: blur(10px);
  position: relative;
  overflow: hidden;
}

/* All dashboard surfaces stay on stable layers while the wallpaper/ambient
   layer animates underneath. This avoids transient backdrop-filter flashes. */
.stats-page .stats-action-btn,
.stats-page .stats-summary-card,
.stats-page .tool-card,
.stats-page .stats-widget-glass,
.stats-page .dm-glass-card {
  backdrop-filter: none;
}
.dm-card-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  border-bottom: 1px solid var(--dm-glass-border, rgba(201,168,76,0.10));
  font-family: 'Cinzel', Georgia, serif;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.10em;
  text-transform: uppercase;
  color: rgba(201, 168, 76, 0.85);
}

/* ── EDIT MODE WIDGETS ─────────────────────────────────── */
.stats-widgets-grid {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.stats-widget { width: 100%; }
.stats-widget--wide { width: 100%; }
.stats-edit-hint {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: var(--dm-accent-dim, rgba(201,168,76,0.12));
  border: 1px solid var(--dm-glass-border, rgba(201,168,76,0.14));
  border-radius: 6px;
  font-size: 12px;
  color: var(--dm-text-secondary, rgba(200,210,255,0.60));
}
.widget-edit-wrapper {
  border: 1px dashed var(--dm-accent, rgba(201,168,76,0.4));
  border-radius: 8px;
  overflow: hidden;
  transition: opacity 0.2s;
}
.widget-edit-wrapper.widget-hidden { opacity: 0.45; }
.widget-edit-toolbar {
  display: flex;
  align-items: center;
  padding: 4px 8px;
  background: var(--dm-bg-elevated, #22223a);
  gap: 4px;
}
.widget-drag-handle { cursor: grab; color: var(--dm-text-secondary, rgba(200,210,255,0.6)); }
.widget-drag-handle:active { cursor: grabbing; }
.widget-edit-preview {
  display: flex;
  align-items: center;
  pointer-events: none;
  opacity: 0.7;
  max-height: 160px;
  overflow: hidden;
}

/* ── NO CAMPAIGN ───────────────────────────────────────── */
.stats-no-campaign {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 60vh;
  text-align: center;
}

/* ── RESPONSIVE ────────────────────────────────────────── */
@media (max-width: 1100px) {
  .stats-world-grid { grid-template-columns: repeat(4, 1fr); }
  .stats-tools-grid { grid-template-columns: repeat(3, 1fr); }
  .stats-widgets-grid { flex-direction: column; }
  .stats-widget--wide { width: 100%; }
}
@media (max-width: 860px) {
  .stats-hero { grid-template-columns: 160px 1fr 160px; }
  .stats-hero .stats-hero-dice { display: none; }
  .stats-hero { grid-template-columns: 1fr auto; }
  .stats-hero-center { text-align: left; }
  .stats-hero-meta { justify-content: flex-start; }
  .stats-world-grid { grid-template-columns: repeat(2, 1fr); }
  .stats-tools-grid { grid-template-columns: repeat(2, 1fr); }
  .stats-content { padding: 0 16px 80px; }
}
@media (max-width: 540px) {
  .stats-quick-strip { flex-wrap: wrap; }
  .stats-quick-item { min-width: 50%; }
  .stats-world-grid { grid-template-columns: repeat(2, 1fr); }
  .stats-tools-grid { grid-template-columns: 1fr; }
}

/* ── FANTASY LIGHT: Stats page overrides ─────────────────── */
:global(.v-theme--fantasy-light .stats-quick-item) {
  box-shadow: 0 2px 8px rgba(48,76,96,0.12);
}
:global(.v-theme--fantasy-light .stats-quick-item:hover) {
  box-shadow: 0 4px 14px rgba(48,76,96,0.18);
}
:global(.v-theme--fantasy-light .world-entity-card) {
  backdrop-filter: none !important;
  background: rgba(246,249,252,0.86) !important;
  box-shadow: 0 2px 10px rgba(48,76,96,0.14);
}
:global(.v-theme--fantasy-light .world-entity-card:hover) {
  transform: translateY(-2px);
  box-shadow: 0 5px 16px rgba(48,76,96,0.20);
}
:global(.v-theme--fantasy-light .stats-widget-glass) {
  backdrop-filter: none !important;
  background: rgba(246,249,252,0.86) !important;
  box-shadow: 0 2px 12px rgba(48,76,96,0.14);
}
:global(.v-theme--fantasy-light .tool-card:hover) {
  box-shadow: 0 10px 28px rgba(48,76,96,0.20);
}
/* Section title decorative line */
:global(.v-theme--fantasy-light .stats-section-title::after) {
  background: linear-gradient(to right, rgba(91,127,149,0.42), transparent);
}
/* Title text shadow: light glow instead of dark shadow */
:global(.v-theme--fantasy-light .stats-campaign-title) {
  text-shadow: 0 1px 8px rgba(245,250,253,0.80), 0 2px 20px rgba(201,220,233,0.46);
}
/* Section titles: gold accent, same style as dark mode */
:global(.v-theme--fantasy-light .stats-section-title) {
  text-shadow: none !important;
  color: var(--dm-accent) !important;
}
</style>
