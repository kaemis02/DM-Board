<template>
  <v-navigation-drawer
    :model-value="modelValue"
    :rail="rail"
    permanent
    @update:model-value="$emit('update:model-value', $event)"
  >
    <!-- Fixed top: rail toggle only (brand lives in AppBar) -->
    <template #prepend>
      <v-list-item nav>
        <template #prepend>
          <v-btn
            :icon="rail ? 'mdi-chevron-right' : 'mdi-menu'"
            variant="text"
            size="small"
            @click.stop="$emit('update:rail', !rail)"
          />
        </template>
        <v-list-item-title v-if="!rail" class="text-caption text-medium-emphasis">
          {{ $t('app.title') }}
        </v-list-item-title>
      </v-list-item>
      <v-divider />
    </template>

    <!-- Scrollable middle -->
    <LayoutNavigationEditor v-if="editing && !rail" @done="editing = false" />
    <v-list v-else density="compact" nav>
      <!-- Stats / Campaign home -->
      <v-list-item
        prepend-icon="mdi-view-dashboard"
        :title="$t('nav.dashboard')"
        value="stats"
        to="/"
      />

      <!-- Dashboard boards area (right below Stats) -->
      <v-list-item
        prepend-icon="mdi-view-dashboard-outline"
        :title="$t('boards.title')"
        value="dashboard"
        to="/dashboard"
        :disabled="!hasActiveCampaign"
        :class="{ 'dashboard-nav-active': isBoardPage }"
      />

      <!-- Partida group -->
      <v-divider class="my-1" />
      <v-list-subheader v-if="!rail">{{ $t('nav.groups.play') }}</v-list-subheader>
      <template v-for="entry in playEntries" :key="entry">
        <v-list-item
          :prepend-icon="NAV_ITEMS[entry].icon()"
          :title="$t(NAV_ITEMS[entry].title)"
          :value="entry"
          :disabled="NAV_ITEMS[entry].needsCampaign && !hasActiveCampaign"
          :to="NAV_ITEMS[entry].to"
          :class="{ 'encounter-active': entry === 'encounters' && hasCombatActive }"
        >
          <template v-if="entry === 'notes' && notesStore.pendingCount > 0" #append>
            <v-badge :content="notesStore.pendingCount" color="primary" inline />
          </template>
        </v-list-item>
      </template>


      <!-- Tools group -->
      <v-divider class="my-1" />
      <v-list-subheader v-if="!rail">{{ $t('nav.groups.tools') }}</v-list-subheader>
      <template v-for="entry in toolEntries" :key="entry">
        <v-list-item
          :prepend-icon="NAV_ITEMS[entry].icon()"
          :title="$t(NAV_ITEMS[entry].title)"
          :value="entry"
          :disabled="NAV_ITEMS[entry].needsCampaign && !hasActiveCampaign"
          :to="entry !== 'dice' ? NAV_ITEMS[entry].to : undefined"
          :active="entry === 'dice' ? diceDrawerOpen : undefined"
          :class="{ 'dice-active': entry === 'dice' && diceDrawerOpen }"
          @click="entry === 'dice' ? (diceDrawerOpen = true) : undefined"
        />
      </template>
    </v-list>

    <template #append>
      <v-divider />
      <v-list density="compact" nav>
        <v-list-item
          prepend-icon="mdi-database"
          :title="rail ? '' : $t('nav.referenceData')"
          to="/reference-data"
        />
        <v-list-item
          prepend-icon="mdi-cog"
          :title="rail ? '' : $t('nav.settings')"
          to="/settings"
        />
        <LayoutThemeSwitcher :rail="rail" />
      </v-list>
    </template>
  </v-navigation-drawer>
</template>

<script setup lang="ts">
import { isNavDivider } from '~~/types/navigation'

const route = useRoute()
const { layout, ready, load: loadLayout, retry: retryLayout } = useNavigationLayout()
await loadLayout()

const editing = ref(false)
const snackbarStore = useSnackbarStore()
const { t } = useI18n()
async function startEditing() {
  if (!ready.value) await retryLayout()
  if (ready.value) editing.value = true
  else snackbarStore.error(t('nav.arrange.loadFailed'))
}

const notesStore = useNotesStore()
const diceDrawerOpen = useState('dice-drawer-open', () => false)
const encounterStore = useEncounterStore()
const workspaceStore = useWorkspaceStore()
const campaignStore = useCampaignStore()

const hasCombatActive = computed(() =>
  encounterStore.encounters.some(e => e.status === 'active'),
)

const isBoardPage = computed(() => /^\/dashboard\/\d+/.test(route.path))
const currentBoardId = computed(() => {
  const m = route.path.match(/^\/dashboard\/(\d+)/)
  return m ? m[1] ?? null : null
})

// Split navigation entries into play and tool groups from saved layout
const allowed = new Set(['npcs', 'monsters', 'locations', 'items', 'factions', 'players', 'sessions', 'encounters', 'calendar', 'lore', 'notes', 'library', 'dice'])
const playKeys = new Set(['npcs', 'monsters', 'locations', 'items', 'factions', 'players', 'sessions', 'lore'])
const toolKeys = new Set(['notes', 'library', 'dice', 'encounters', 'calendar'])

const orderedEntries = computed(() =>
  layout.value.filter((entry): entry is keyof typeof NAV_ITEMS => !isNavDivider(entry) && allowed.has(entry)),
)
const playEntries = computed(() => orderedEntries.value.filter(e => playKeys.has(e) && (e !== 'monsters' || /d&d|dnd|dungeons\s*\&?\s*dragons|pf2e|pathfinder|savage-worlds|savage worlds/i.test(`${campaignStore.gameSystem?.id ?? ''} ${campaignStore.gameSystem?.name ?? ''}`))))
const toolEntries = computed(() => orderedEntries.value.filter(e => toolKeys.has(e)))

// Recursos: tile kind counts from active board
const RESOURCE_META: Array<{ kinds: string[], icon: string, labelKey: string }> = [
  { kinds: ['image'], icon: 'mdi-image-outline', labelKey: 'nav.resTiles.images' },
  { kinds: ['markdown', 'label'], icon: 'mdi-note-text-outline', labelKey: 'nav.resTiles.notes' },
  { kinds: ['npc'], icon: 'mdi-account-group-outline', labelKey: 'nav.resTiles.npcs' },
  { kinds: ['location'], icon: 'mdi-map-marker-outline', labelKey: 'nav.resTiles.locations' },
  { kinds: ['pdf'], icon: 'mdi-file-pdf-box', labelKey: 'nav.resTiles.docs' },
  { kinds: ['web'], icon: 'mdi-link-variant', labelKey: 'nav.resTiles.links' },
  { kinds: ['encounter'], icon: 'mdi-sword-cross', labelKey: 'nav.resTiles.encounters' },
  { kinds: ['lore'], icon: 'mdi-book-open-variant', labelKey: 'nav.resTiles.lore' },
  { kinds: ['item'], icon: 'mdi-treasure-chest', labelKey: 'nav.resTiles.items' },
]

const resourceCounts = computed(() => {
  const counts = workspaceStore.tileKindCounts
  return RESOURCE_META
    .map(meta => ({
      kind: meta.kinds[0]!,
      icon: meta.icon,
      label: t(meta.labelKey),
      count: meta.kinds.reduce((sum, k) => sum + (counts[k] ?? 0), 0),
    }))
    .filter(r => r.count > 0)
})
const hasResources = computed(() => resourceCounts.value.length > 0)

interface Props {
  modelValue: boolean
  rail: boolean
  hasActiveCampaign: boolean
  activeCampaignName?: string | null
  isSearchActive: boolean
}

const props = defineProps<Props>()

watch(() => props.rail, (rail) => {
  if (rail) editing.value = false
})

defineEmits<{
  'update:model-value': [value: boolean]
  'update:rail': [value: boolean]
  'search-click': []
}>()
</script>

<style scoped>
.encounter-active {
  color: rgb(var(--v-theme-error)) !important;
}
.encounter-active :deep(.v-icon) {
  color: rgb(var(--v-theme-error)) !important;
}
.dice-active :deep(.v-list-item__prepend .v-icon) {
  color: rgb(var(--v-theme-primary));
}
.dashboard-nav-active {
  color: rgb(var(--v-theme-primary));
}
.sidebar-subheader {
  font-size: 0.65rem !important;
  letter-spacing: 0.08em;
  opacity: 0.6;
  padding-top: 4px;
  padding-bottom: 2px;
}
</style>
