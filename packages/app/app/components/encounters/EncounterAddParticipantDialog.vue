<template>
  <v-dialog v-model="internalShow" max-width="560" scrollable>
    <v-card>
      <v-card-title class="d-flex align-center">
        <v-icon class="mr-2">mdi-account-plus</v-icon>
        {{ $t('encounters.addParticipants') }}
        <v-spacer />
        <v-btn icon="mdi-close" variant="text" size="small" @click="close" />
      </v-card-title>

      <v-divider />

      <!-- Tab selector -->
      <v-tabs v-model="activeTab" density="compact" class="px-4 pt-2">
        <v-tab value="npc">{{ $t('npcs.title') }}</v-tab>
        <v-tab value="player">{{ $t('players.title') }}</v-tab>
        <v-tab value="monster">{{ $t('encounters.monsters') }}</v-tab>
      </v-tabs>

      <v-divider />

      <v-card-text>
        <!-- Search bar -->
        <div class="d-flex ga-2 mb-3 mt-1">
          <v-text-field
            v-model="searchQuery"
            :placeholder="$t('common.search')"
            prepend-inner-icon="mdi-magnify"
            variant="outlined"
            density="compact"
            clearable
            hide-details
          />
          <!-- CR filter for monsters -->
          <v-select
            v-if="activeTab === 'monster'"
            v-model="monsterCrMax"
            :items="CR_OPTIONS"
            label="Max CR"
            variant="outlined"
            density="compact"
            hide-details
            clearable
            style="max-width: 110px;"
          />
          <!-- Monster type filter -->
          <v-select
            v-if="activeTab === 'monster'"
            v-model="monsterTypeFilter"
            :items="MONSTER_TYPES"
            :label="$t('encounters.monsterType')"
            variant="outlined"
            density="compact"
            hide-details
            clearable
            style="max-width: 140px;"
          />
        </div>

        <!-- NPCs / Players tab -->
        <template v-if="activeTab !== 'monster'">
          <div v-if="loading" class="text-center py-6">
            <v-progress-circular indeterminate color="primary" />
          </div>

          <v-list v-else-if="entities.length > 0" density="compact" style="max-height: 320px; overflow-y: auto;">
            <v-list-item
              v-for="entity in entities"
              :key="entity.id"
              :disabled="isAlreadyInEncounter(entity.id)"
            >
              <template #prepend>
                <v-avatar :color="activeTab === 'player' ? 'cyan-lighten-4' : 'blue-lighten-4'" size="36">
                  <v-img v-if="entity.image_url" :src="`/uploads/${entity.image_url}`" />
                  <v-icon v-else size="20">{{ activeTab === 'player' ? 'mdi-account-star' : 'mdi-account' }}</v-icon>
                </v-avatar>
              </template>

              <v-list-item-title>
                {{ entity.name }}
                <v-chip v-if="isAlreadyInEncounter(entity.id)" size="x-small" color="warning" class="ml-1">
                  {{ $t('encounters.alreadyInCombat') }}
                </v-chip>
              </v-list-item-title>

              <v-list-item-subtitle v-if="entity.resources.length > 0">
                <span v-if="entity.autoHpField" class="text-success">
                  <v-icon size="12" color="success">mdi-check-circle</v-icon>
                  {{ $t('encounters.hp') }}: {{ getResource(entity, entity.autoHpField)?.current }}/{{ getResource(entity, entity.autoHpField)?.max }}
                </span>
                <span v-else class="text-warning">
                  <v-icon size="12" color="warning">mdi-alert</v-icon>
                  {{ $t('encounters.noHpDetected') }}
                </span>
              </v-list-item-subtitle>
              <v-list-item-subtitle v-else>
                <span class="text-error">
                  <v-icon size="12" color="error">mdi-alert-circle</v-icon>
                  {{ $t('encounters.noResources') }}
                </span>
              </v-list-item-subtitle>

              <template #append>
                <div class="d-flex align-center ga-1">
                  <v-text-field
                    v-if="requireInitiative"
                    v-model.number="initiativeInputs[entity.id]"
                    type="number"
                    density="comfortable"
                    variant="outlined"
                    hide-details
                    :label="$t('encounters.initiative')"
                    :hint="entity.dexMod != null ? `DEX ${entity.dexMod >= 0 ? '+' : ''}${entity.dexMod}` : undefined"
                    style="width: 80px; font-size: 18px; font-weight: 700;"
                    :disabled="isAlreadyInEncounter(entity.id)"
                    @keydown.enter="onAddEntityClick(entity)"
                  />

                  <v-menu v-if="entity.resources.length > 1">
                    <template #activator="{ props: menuProps }">
                      <v-btn
                        icon="mdi-heart-cog"
                        size="x-small"
                        variant="text"
                        v-bind="menuProps"
                        :title="$t('encounters.selectHpResource')"
                        :disabled="isAlreadyInEncounter(entity.id)"
                      />
                    </template>
                    <v-list density="compact">
                      <v-list-item
                        v-for="r in entity.resources"
                        :key="r.name"
                        @click="addEntityWithResource(entity, r.name)"
                      >
                        <v-list-item-title>{{ translateLabel(r.label) }} ({{ r.current }}/{{ r.max }})</v-list-item-title>
                      </v-list-item>
                    </v-list>
                  </v-menu>

                  <v-btn
                    icon="mdi-plus"
                    size="small"
                    color="primary"
                    variant="text"
                    :disabled="isAlreadyInEncounter(entity.id) || (requireInitiative && initiativeInputs[entity.id] == null)"
                    @click="onAddEntityClick(entity)"
                  />
                </div>
              </template>
            </v-list-item>
          </v-list>

          <div v-else class="text-center py-6 text-medium-emphasis">
            <div>{{ $t('common.noResults') }}</div>
            <div class="text-body-medium mt-1">{{ $t('encounters.onlyWithStats') }}</div>
          </div>
        </template>

        <!-- Monsters tab -->
        <template v-else>
          <!-- Guide state: no search typed yet -->
          <div v-if="!searchQuery.trim() && monsters.length === 0 && !monstersLoading" class="py-4">
            <div class="d-flex align-center ga-2 text-medium-emphasis mb-3">
              <v-icon>mdi-information-outline</v-icon>
              <span class="text-body-2">{{ $t('encounters.monsterSearchHint') }}</span>
            </div>
            <div class="d-flex flex-wrap ga-1">
              <v-chip
                v-for="suggestion in QUICK_SEARCHES"
                :key="suggestion"
                size="small"
                variant="tonal"
                color="primary"
                @click="searchQuery = suggestion"
              >{{ suggestion }}</v-chip>
            </div>
          </div>

          <div v-else-if="monstersLoading" class="text-center py-6">
            <v-progress-circular indeterminate color="primary" />
          </div>

          <v-list v-else-if="monsters.length > 0" density="compact" style="max-height: 280px; overflow-y: auto;">
            <v-list-item
              v-for="monster in monsters"
              :key="monster.id"
              class="monster-row"
            >
              <template #prepend>
                <v-avatar color="red-darken-4" size="32" class="mr-2">
                  <v-icon size="18" :icon="monsterIcon(monster.icon_type)" />
                </v-avatar>
              </template>

              <v-list-item-title class="d-flex align-center ga-1" style="font-size: 0.875rem;">
                {{ monster.name }}
                <v-chip size="x-small" color="orange-darken-2" variant="tonal" label>CR {{ monster.cr }}</v-chip>
                <v-chip v-if="addedMonsterCounts[monster.id]" size="x-small" color="success" variant="tonal">
                  ×{{ addedMonsterCounts[monster.id] }} {{ $t('encounters.inCombat') }}
                </v-chip>
              </v-list-item-title>
              <v-list-item-subtitle style="font-size: 0.75rem;">
                {{ monster.type }}<span v-if="monster.ac"> · AC {{ monster.ac }}</span><span v-if="monster.hp"> · {{ monster.hp }} HP</span>
              </v-list-item-subtitle>

              <template #append>
                <div class="d-flex align-center ga-1">
                  <v-text-field
                    v-if="requireInitiative"
                    v-model.number="monsterInitiativeInputs[monster.id]"
                    type="number"
                    density="compact"
                    variant="outlined"
                    hide-details
                    :placeholder="$t('encounters.initiative')"
                    style="width: 64px; font-size: 0.8rem;"
                  />
                  <v-text-field
                    v-model.number="monsterQtyInputs[monster.id]"
                    type="number"
                    min="1"
                    max="20"
                    density="compact"
                    variant="outlined"
                    hide-details
                    placeholder="1"
                    style="width: 60px; font-size: 0.875rem; text-align: center;"
                    :title="$t('encounters.quantity')"
                  />
                  <v-btn
                    icon="mdi-plus"
                    size="small"
                    color="primary"
                    variant="tonal"
                    @click="addMonster(monster)"
                  />
                </div>
              </template>
            </v-list-item>
          </v-list>

          <div v-else-if="monstersError" class="text-center py-6 text-error">
            <v-icon size="40" class="mb-2">mdi-alert-circle</v-icon>
            <div>{{ $t('common.error') }}</div>
          </div>
          <div v-else class="text-center py-4 text-medium-emphasis">
            <v-icon icon="mdi-skull" size="32" class="mb-1" />
            <div class="text-body-2">{{ $t('encounters.noMonstersFound') }}</div>
          </div>

          <!-- Custom monster quick-create -->
          <v-divider class="my-3" />
          <div>
            <div class="text-caption text-medium-emphasis mb-2">
              {{ $t('encounters.createCustomMonster') }}
            </div>
            <div class="d-flex ga-2 align-center flex-wrap">
              <v-text-field
                v-model="customMonsterForm.name"
                :label="$t('common.name')"
                variant="outlined"
                density="compact"
                hide-details
                style="min-width: 140px;"
              />
              <v-text-field
                v-model.number="customMonsterForm.hp"
                label="HP"
                type="number"
                variant="outlined"
                density="compact"
                hide-details
                style="width: 70px;"
              />
              <v-text-field
                v-model.number="customMonsterForm.ac"
                label="AC"
                type="number"
                variant="outlined"
                density="compact"
                hide-details
                style="width: 70px;"
              />
              <v-text-field
                v-model="customMonsterForm.cr"
                label="CR"
                variant="outlined"
                density="compact"
                hide-details
                style="width: 70px;"
              />
              <v-btn
                :disabled="!customMonsterForm.name || creatingCustomMonster"
                :loading="creatingCustomMonster"
                color="primary"
                size="small"
                @click="createCustomMonster"
              >
                {{ $t('common.create') }}
              </v-btn>
            </div>
          </div>
        </template>
      </v-card-text>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import type { EncounterParticipant } from '~~/types/encounter'

const { t } = useI18n()
const campaignStore = useCampaignStore()
const encounterStore = useEncounterStore()
const snackbarStore = useSnackbarStore()

interface ResourceField {
  name: string
  label: string
  current: number
  max: number
}

interface EncounterEntity {
  id: number
  name: string
  image_url?: string | null
  type_name: string
  resources: ResourceField[]
  autoHpField: string | null
  initiativeDefault: number | null
  dexMod: number | null
}

interface MonsterResult {
  id: number
  slug: string
  name: string
  cr: string
  type: string
  size: string
  alignment: string | null
  ac: number
  hp: number
  dex: number
  legendary_actions: string | null
  icon_type: string
  source: string
  campaign_id: number | null
}

const props = withDefaults(defineProps<{
  modelValue: boolean
  encounterId: number
  existingParticipants?: EncounterParticipant[]
  requireInitiative?: boolean
}>(), {
  existingParticipants: () => [],
  requireInitiative: false,
})

const emit = defineEmits<{
  'update:modelValue': [boolean]
}>()

const internalShow = computed({
  get: () => props.modelValue,
  set: v => emit('update:modelValue', v),
})

const CR_OPTIONS = [
  { title: 'CR 0', value: 0 },
  { title: 'CR 1/8', value: 0.125 },
  { title: 'CR 1/4', value: 0.25 },
  { title: 'CR 1/2', value: 0.5 },
  { title: 'CR 1', value: 1 },
  { title: 'CR 2', value: 2 },
  { title: 'CR 3', value: 3 },
  { title: 'CR 4', value: 4 },
  { title: 'CR 5', value: 5 },
  { title: 'CR 10', value: 10 },
  { title: 'CR 15', value: 15 },
  { title: 'CR 20', value: 20 },
  { title: 'CR 30', value: 30 },
]

const MONSTER_TYPES = [
  'aberration', 'beast', 'celestial', 'construct', 'dragon',
  'elemental', 'fey', 'fiend', 'giant', 'humanoid',
  'monstrosity', 'ooze', 'plant', 'swarm', 'undead',
]

const QUICK_SEARCHES = ['Goblin', 'Dragon', 'Skeleton', 'Wolf', 'Zombie', 'Ogre', 'Troll']

const MONSTER_ICONS: Record<string, string> = {
  dragon: 'mdi-fire',
  undead: 'mdi-skull',
  beast: 'mdi-paw',
  humanoid: 'mdi-account',
  monstrosity: 'mdi-alert-circle-outline',
  fiend: 'mdi-fire',
  celestial: 'mdi-star',
  construct: 'mdi-robot',
  elemental: 'mdi-fire',
  fey: 'mdi-star',
  giant: 'mdi-human-male',
  ooze: 'mdi-water',
  plant: 'mdi-leaf',
  aberration: 'mdi-eye',
  swarm: 'mdi-circle-multiple',
}

const activeTab = ref('npc')
const searchQuery = ref('')
const loading = ref(false)
const entities = ref<EncounterEntity[]>([])
const initiativeInputs = ref<Record<number, number | undefined>>({})

// Monster state
const monstersLoading = ref(false)
const monstersError = ref(false)
const monsters = ref<MonsterResult[]>([])
const monsterCrMax = ref<number | null>(null)
const monsterTypeFilter = ref<string | null>(null)
const monsterQtyInputs = ref<Record<number, number>>({})
const monsterInitiativeInputs = ref<Record<number, number | undefined>>({})

// Counts of each monster already in the encounter (by monster_id)
const addedMonsterCounts = computed(() => {
  const counts: Record<number, number> = {}
  for (const p of props.existingParticipants) {
    if (p.monster_id) counts[p.monster_id] = (counts[p.monster_id] ?? 0) + 1
  }
  return counts
})

const customMonsterForm = ref({ name: '', hp: 10, ac: 10, cr: '1' })
const creatingCustomMonster = ref(false)

let searchTimeout: ReturnType<typeof setTimeout> | null = null

function monsterIcon(iconType: string): string {
  return MONSTER_ICONS[iconType] ?? 'mdi-skull-crossbones'
}

function isAlreadyInEncounter(entityId: number): boolean {
  return props.existingParticipants.some(p => p.entity_id === entityId)
}

watch(activeTab, () => {
  searchQuery.value = ''
  if (activeTab.value !== 'monster') loadEntities()
  // Monster tab starts empty — user searches to load results
})

watch(searchQuery, (q) => {
  if (searchTimeout) clearTimeout(searchTimeout)
  searchTimeout = setTimeout(() => {
    if (activeTab.value === 'monster') loadMonsters(q)
    else loadEntities(q)
  }, 300)
})

watch([monsterCrMax, monsterTypeFilter], () => loadMonsters(searchQuery.value))

watch(() => props.modelValue, (visible) => {
  if (visible) {
    activeTab.value = 'npc'
    searchQuery.value = ''
    initiativeInputs.value = {}
    monsterQtyInputs.value = {}
    monsterInitiativeInputs.value = {}
    monsterCrMax.value = null
    monsterTypeFilter.value = null
    customMonsterForm.value = { name: '', hp: 10, ac: 10, cr: '1' }
    loadEntities()
  }
})

async function loadEntities(search?: string) {
  if (!campaignStore.activeCampaignId) return
  loading.value = true
  const type = activeTab.value === 'player' ? 'Player' : 'NPC'
  try {
    const query: Record<string, string | number> = {
      campaignId: campaignStore.activeCampaignId,
      type,
    }
    if (search?.trim()) query.search = search.trim()
    const loaded = await $fetch<EncounterEntity[]>('/api/encounters/entities', { query })
    entities.value = loaded
    if (props.requireInitiative) {
      for (const entity of loaded) {
        if (initiativeInputs.value[entity.id] == null && entity.initiativeDefault != null) {
          initiativeInputs.value[entity.id] = entity.initiativeDefault
        }
      }
    }
  }
  catch {
    entities.value = []
  }
  finally {
    loading.value = false
  }
}

async function loadMonsters(search?: string) {
  if (!campaignStore.activeCampaignId) return
  monstersLoading.value = true
  monstersError.value = false
  try {
    const query: Record<string, string | number> = {
      campaign_id: campaignStore.activeCampaignId,
      limit: 100,
    }
    if (search?.trim()) query.q = search.trim()
    if (monsterCrMax.value != null) query.cr_max = monsterCrMax.value
    if (monsterTypeFilter.value) query.type = monsterTypeFilter.value
    const result = await $fetch<MonsterResult[]>('/api/monsters', { query })
    monsters.value = result
    // Initialize qty to 1 for any new monster entries
    for (const m of result) {
      if (monsterQtyInputs.value[m.id] == null) monsterQtyInputs.value[m.id] = 1
    }
  }
  catch {
    monsters.value = []
    monstersError.value = true
  }
  finally {
    monstersLoading.value = false
  }
}

function translateLabel(label: string): string {
  return label.startsWith('statPresets.') ? t(label) : label
}

function getResource(entity: EncounterEntity, fieldName: string): ResourceField | undefined {
  return entity.resources.find(r => r.name === fieldName)
}

function onAddEntityClick(entity: EncounterEntity) {
  const hpField = entity.autoHpField ?? entity.resources[0]?.name ?? null
  addEntityWithResource(entity, hpField)
}

async function addEntityWithResource(entity: EncounterEntity, hpFieldName: string | null) {
  if (isAlreadyInEncounter(entity.id)) return

  let currentHp = 0
  let maxHp = 0
  if (hpFieldName) {
    const resource = entity.resources.find(r => r.name === hpFieldName)
    if (resource) { currentHp = resource.current; maxHp = resource.max }
  }

  const initiative = props.requireInitiative
    ? (initiativeInputs.value[entity.id] ?? null)
    : (entity.initiativeDefault ?? null)

  const ok = await encounterStore.addParticipantsWithHp(props.encounterId, [{ entityId: entity.id, currentHp, maxHp }])
  if (!ok) return

  if (initiative != null) {
    const newParticipant = encounterStore.participants.findLast(p => p.entity_id === entity.id)
    if (newParticipant) {
      await encounterStore.updateParticipant(props.encounterId, newParticipant.id, { initiative })
    }
    await encounterStore.sortByInitiative()
  }

  initiativeInputs.value[entity.id] = undefined
  snackbarStore.success(t('encounters.participantAdded'))
}

async function addMonster(monster: MonsterResult) {
  const qty = Math.max(1, Math.min(20, monsterQtyInputs.value[monster.id] ?? 1))
  const dexMod = Math.floor(((monster.dex ?? 10) - 10) / 2)

  for (let i = 0; i < qty; i++) {
    const ok = await encounterStore.addMonsterParticipant(props.encounterId, {
      monsterId: monster.id,
      name: monster.name,
      currentHp: monster.hp ?? 0,
      maxHp: monster.hp ?? 0,
      ac: monster.ac ?? 10,
    })
    if (!ok) break

    if (props.requireInitiative) {
      const baseInit = monsterInitiativeInputs.value[monster.id]
      const rollVal = Math.floor(Math.random() * 20) + 1 + dexMod
      const finalInit = baseInit != null ? baseInit : rollVal
      const newParticipant = encounterStore.participants.at(-1)
      if (newParticipant) {
        await encounterStore.updateParticipant(props.encounterId, newParticipant.id, { initiative: finalInit })
      }
    }
  }

  if (props.requireInitiative) {
    await encounterStore.sortByInitiative()
  }

  monsterQtyInputs.value[monster.id] = 1
  monsterInitiativeInputs.value[monster.id] = undefined
  snackbarStore.success(qty > 1 ? t('encounters.participantsAdded', { count: qty }) : t('encounters.participantAdded'))
}

const monstersRefreshKey = useState('monsters-refresh-key', () => 0)

async function createCustomMonster() {
  if (!customMonsterForm.value.name || !campaignStore.activeCampaignId) return
  creatingCustomMonster.value = true
  try {
    const created = await $fetch<MonsterResult>('/api/monsters', {
      method: 'POST',
      body: {
        name: customMonsterForm.value.name,
        hp: customMonsterForm.value.hp,
        ac: customMonsterForm.value.ac,
        cr: customMonsterForm.value.cr,
        campaign_id: campaignStore.activeCampaignId,
      },
    })
    monsters.value.unshift(created)
    if (monsterQtyInputs.value[created.id] == null) monsterQtyInputs.value[created.id] = 1
    customMonsterForm.value = { name: '', hp: 10, ac: 10, cr: '1' }
    monstersRefreshKey.value++
    snackbarStore.success(t('encounters.customMonsterCreated'))
  }
  catch {
    snackbarStore.error(t('common.error'))
  }
  finally {
    creatingCustomMonster.value = false
  }
}

function close() {
  emit('update:modelValue', false)
}
</script>
