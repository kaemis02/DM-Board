<template>
  <v-container v-if="isSupportedMonsterCampaign" fluid class="pa-4">
    <div class="d-flex align-center justify-space-between mb-4">
      <UiPageHeader :title="$t('nav.monsters')" :subtitle="`${filteredMonsters.length} ${$t('monsters.subtitle')}`" />
      <v-btn
        color="primary"
        prepend-icon="mdi-plus"
        variant="tonal"
        size="small"
        @click="showCreateDialog = true"
      >{{ $t('monsters.create') }}</v-btn>
    </div>

    <!-- Search + filters -->
    <div class="d-flex ga-2 mb-4 flex-wrap">
      <v-text-field
        v-model="search"
        :placeholder="$t('common.search')"
        prepend-inner-icon="mdi-magnify"
        variant="outlined"
        density="compact"
        hide-details
        clearable
        style="max-width: 320px;"
      />
      <v-select
        v-model="filterCrMax"
        :items="CR_OPTIONS"
        label="Max CR"
        variant="outlined"
        density="compact"
        hide-details
        clearable
        style="max-width: 120px;"
      />
      <v-select
        v-model="filterType"
        :items="MONSTER_TYPES"
        :label="$t('encounters.monsterType')"
        variant="outlined"
        density="compact"
        hide-details
        clearable
        style="max-width: 160px;"
      />
      <v-btn-toggle v-model="sourceFilter" density="compact" variant="outlined">
        <v-btn value="all" size="small">{{ $t('common.all') }}</v-btn>
        <v-btn value="srd" size="small">{{ bundledLabel }}</v-btn>
        <v-btn value="custom" size="small">{{ $t('monsters.custom') }}</v-btn>
      </v-btn-toggle>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="text-center py-12">
      <v-progress-circular indeterminate color="primary" size="48" />
    </div>

    <!-- Empty compendium -->
    <div v-else-if="monsters.length === 0" class="text-center py-12 text-medium-emphasis">
      <v-icon size="64" class="mb-4">mdi-fire</v-icon>
      <div class="text-h6 mb-2">{{ $t('monsters.compendiumEmpty') }}</div>
      <div class="text-body-2 mb-4">{{ $t('monsters.compendiumEmptyHint') }}</div>
    </div>

    <!-- No search results -->
    <div v-else-if="filteredMonsters.length === 0" class="text-center py-12 text-medium-emphasis">
      <v-icon icon="mdi-skull" size="48" class="mb-3" />
      <div>{{ $t('encounters.noMonstersFound') }}</div>
    </div>

    <!-- Monster grid -->
    <div v-else class="monster-grid">
      <MonstersMonsterCard
        v-for="monster in pagedMonsters"
        :key="monster.id"
        :monster="monster"
        @view="openDetail"
        @delete="deleteMonster"
      />
    </div>
    <v-pagination v-if="filteredMonsters.length > pageSize" v-model="page" :length="Math.ceil(filteredMonsters.length / pageSize)" :total-visible="7" class="mt-4" />

    <!-- Monster detail dialog -->
    <MonstersMonsterDetailDialog v-model="showDetailDialog" :monster-id="detailMonsterId" />

    <!-- Create custom monster dialog -->
    <v-dialog v-model="showCreateDialog" max-width="440">
      <v-card>
        <v-card-title class="d-flex align-center">
          <v-icon class="mr-2">mdi-plus-circle-outline</v-icon>
          {{ $t('monsters.create') }}
          <v-spacer />
          <v-btn icon="mdi-close" variant="text" size="small" @click="showCreateDialog = false" />
        </v-card-title>
        <v-divider />
        <v-card-text>
          <div class="d-flex flex-column ga-3">
            <v-text-field v-model="newMonster.name" :label="$t('common.name')" variant="outlined" density="compact" hide-details autofocus />
            <v-select v-model="newMonster.type" :items="MONSTER_TYPES" :label="$t('encounters.monsterType')" variant="outlined" density="compact" hide-details />
            <div class="d-flex ga-2">
              <v-text-field v-model="newMonster.cr" label="CR" variant="outlined" density="compact" hide-details />
              <v-text-field v-model.number="newMonster.hp" label="HP" type="number" variant="outlined" density="compact" hide-details />
              <v-text-field v-model.number="newMonster.ac" label="AC" type="number" variant="outlined" density="compact" hide-details />
            </div>
            <v-textarea v-model="newMonster.description" :label="$t('common.description')" variant="outlined" density="compact" hide-details rows="2" />
          </div>
        </v-card-text>
        <v-card-actions class="px-4 pb-4">
          <v-spacer />
          <v-btn variant="text" @click="showCreateDialog = false">{{ $t('common.cancel') }}</v-btn>
          <v-btn
            color="primary"
            variant="tonal"
            :disabled="!newMonster.name.trim() || creating"
            :loading="creating"
            @click="createMonster"
          >{{ $t('common.create') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-container>
  <v-container v-else class="text-center py-16">
    <v-icon icon="mdi-skull" size="64" class="mb-4" color="primary" />
      <div class="text-h6 mb-2">{{ $t('monsters.systemUnavailable') }}</div>
      <div class="text-body-2 text-medium-emphasis">{{ $t('monsters.systemUnavailableHint') }}</div>
  </v-container>
</template>

<script setup lang="ts">
const { t } = useI18n()
const campaignStore = useCampaignStore()
const snackbarStore = useSnackbarStore()
const isSupportedMonsterCampaign = computed(() => /d&d|dnd|dungeons\s*\&?\s*dragons|pf2e|pathfinder|savage-worlds|savage worlds/i.test(`${campaignStore.gameSystem?.id ?? ''} ${campaignStore.gameSystem?.name ?? ''}`))

const showDetailDialog = ref(false)
const detailMonsterId = ref<number | null>(null)

function openDetail(monster: { id: number }) {
  detailMonsterId.value = monster.id
  showDetailDialog.value = true
}

interface Monster {
  id: number
  name: string
  cr: string
  type: string
  size: string
  ac: number
  hp: number
  icon_type: string
  source: string
  campaign_id: number | null
}

const CR_OPTIONS = [
  { title: 'CR 0', value: 0 }, { title: 'CR 1/8', value: 0.125 }, { title: 'CR 1/4', value: 0.25 },
  { title: 'CR 1/2', value: 0.5 }, { title: 'CR 1', value: 1 }, { title: 'CR 2', value: 2 },
  { title: 'CR 3', value: 3 }, { title: 'CR 4', value: 4 }, { title: 'CR 5', value: 5 },
  { title: 'CR 10', value: 10 }, { title: 'CR 15', value: 15 }, { title: 'CR 20', value: 20 },
]

const MONSTER_TYPES = [
  'aberration', 'animal', 'beast', 'celestial', 'construct', 'dragon',
  'elemental', 'fey', 'fiend', 'giant', 'humanoid', 'monitor',
  'monstrosity', 'ooze', 'plant', 'swarm', 'undead',
]

const CR_ORDER: Record<string, number> = { '0': 0, '1/8': 0.125, '1/4': 0.25, '1/2': 0.5 }
function crToNum(cr: string): number { return CR_ORDER[cr] ?? Number(cr) ?? 0 }

const monsters = ref<Monster[]>([])
const loading = ref(false)
const search = ref('')
const filterCrMax = ref<number | null>(null)
const filterType = ref<string | null>(null)
const sourceFilter = ref<'all' | 'srd' | 'custom'>('all')
const page = ref(1)
const pageSize = 120
const bundledLabel = computed(() => isSupportedMonsterCampaign.value && /savage[ -]?worlds/i.test(`${campaignStore.gameSystem?.id ?? ''} ${campaignStore.gameSystem?.name ?? ''}`) ? 'Bundled' : 'Compendium')

const showCreateDialog = ref(false)
const creating = ref(false)
const newMonster = ref({ name: '', cr: '1', hp: 10, ac: 10, type: 'humanoid', description: '' })

const filteredMonsters = computed(() => {
  let list = monsters.value
  const q = search.value.trim().toLowerCase()
  if (q) list = list.filter(m => m.name.toLowerCase().includes(q))
  if (filterCrMax.value !== null) list = list.filter(m => crToNum(m.cr) <= (filterCrMax.value ?? 999))
  if (filterType.value) list = list.filter(m => m.type?.toLowerCase().includes(filterType.value!.toLowerCase()))
  if (sourceFilter.value === 'srd') list = list.filter(m => m.source !== 'custom')
  if (sourceFilter.value === 'custom') list = list.filter(m => m.source === 'custom')
  return list
})
const pagedMonsters = computed(() => filteredMonsters.value.slice((page.value - 1) * pageSize, page.value * pageSize))
watch([search, filterCrMax, filterType, sourceFilter], () => { page.value = 1 })

async function loadMonsters() {
  if (!campaignStore.activeCampaignId || !isSupportedMonsterCampaign.value) { monsters.value = []; return }
  loading.value = true
  try {
    monsters.value = await $fetch<Monster[]>('/api/monsters', {
      query: { campaign_id: campaignStore.activeCampaignId, limit: 5000 },
    })
  }
  catch { monsters.value = [] }
  finally { loading.value = false }
}

async function createMonster() {
  if (!newMonster.value.name.trim() || !campaignStore.activeCampaignId) return
  creating.value = true
  try {
    const created = await $fetch<Monster>('/api/monsters', {
      method: 'POST',
      body: {
        name: newMonster.value.name.trim(),
        cr: newMonster.value.cr,
        hp: newMonster.value.hp,
        ac: newMonster.value.ac,
        type: newMonster.value.type,
        campaign_id: campaignStore.activeCampaignId,
      },
    })
    monsters.value.unshift(created)
    showCreateDialog.value = false
    newMonster.value = { name: '', cr: '1', hp: 10, ac: 10, type: 'humanoid', description: '' }
    snackbarStore.success(t('monsters.created'))
  }
  catch { snackbarStore.error(t('common.error')) }
  finally { creating.value = false }
}

async function deleteMonster(monster: Monster) {
  if (monster.source === 'srd') return
  try {
    await $fetch(`/api/monsters/${monster.id}`, { method: 'DELETE' })
    monsters.value = monsters.value.filter(m => m.id !== monster.id)
    snackbarStore.success(t('common.deleted'))
  }
  catch { snackbarStore.error(t('common.error')) }
}

const monstersRefreshKey = useState('monsters-refresh-key', () => 0)
watch(monstersRefreshKey, () => loadMonsters())
watch(isSupportedMonsterCampaign, (enabled) => { if (enabled) loadMonsters() })

onMounted(() => loadMonsters())
</script>

<style scoped>
.monster-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
}
</style>
