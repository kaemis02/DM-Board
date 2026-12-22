<template>
  <v-dialog v-model="internalOpen" max-width="560" scrollable>
    <v-card :title="$t('boards.addEntityTile')">
      <v-card-text>
        <v-tabs v-model="kind" density="compact" class="mb-3">
          <v-tab v-for="k in visibleKinds" :key="k.value" :value="k.value">
            <v-icon start size="16">{{ k.icon }}</v-icon>{{ k.label }}
          </v-tab>
        </v-tabs>
        <v-text-field
          v-model="search"
          density="compact"
          variant="outlined"
          :placeholder="$t('common.search')"
          prepend-inner-icon="mdi-magnify"
          clearable
          hide-details
          class="mb-2"
        />
        <div v-if="loading" class="d-flex justify-center pa-4"><v-progress-circular indeterminate size="28" /></div>
        <v-list v-else density="compact" class="entity-select-list">
          <v-list-item
            v-for="entity in filtered"
            :key="entity.id"
            :title="entity.name"
            :subtitle="entity.description?.slice(0, 80)"
            :prepend-icon="currentKind.icon"
            @click="select(entity)"
          />
          <v-list-item v-if="!filtered.length" class="text-medium-emphasis text-center">{{ $t('common.noResults') }}</v-list-item>
        </v-list>
      </v-card-text>
      <v-card-actions>
        <v-btn
          v-if="canCreateNew"
          variant="tonal"
          prepend-icon="mdi-plus"
          @click="createNew"
        >{{ $t('common.new') }}</v-btn>
        <v-spacer />
        <v-btn @click="internalOpen = false">{{ $t('boards.cancel') }}</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
const props = defineProps<{
  modelValue: boolean
  initialKind?: string
  limitKinds?: string[]
}>()
const emit = defineEmits<{
  'update:modelValue': [v: boolean]
  'select': [kind: string, entity: { id: number, uuid: string, name: string, description?: string, image_url?: string }]
  'create': [kind: string]
}>()

const { t } = useI18n()
const campaignStore = useCampaignStore()
const kind = ref(props.initialKind ?? 'npc')
const search = ref('')
const loading = ref(false)
const entities = ref<Array<{ id: number, uuid: string, name: string, description?: string, image_url?: string }>>([])

const internalOpen = computed({
  get: () => props.modelValue,
  set: v => emit('update:modelValue', v),
})

const ALL_KINDS = computed(() => [
  { value: 'npc', icon: 'mdi-account', label: t('npcs.title') },
  { value: 'player', icon: 'mdi-account-star', label: t('players.title') },
  { value: 'monster', icon: 'mdi-skull', label: t('nav.monsters') },
  { value: 'location', icon: 'mdi-map-marker', label: t('locations.title') },
  { value: 'item', icon: 'mdi-sword', label: t('items.title') },
  { value: 'lore', icon: 'mdi-book-open-variant', label: t('lore.title') },
  { value: 'encounter', icon: 'mdi-sword-cross', label: t('encounters.title') },
  { value: 'faction', icon: 'mdi-shield-outline', label: t('factions.title') },
])

const KINDS = ALL_KINDS
const visibleKinds = computed(() => {
  if (!props.limitKinds?.length) return ALL_KINDS.value
  return ALL_KINDS.value.filter(k => props.limitKinds!.includes(k.value))
})

const canCreateNew = computed(() => ['npc', 'location', 'item'].includes(kind.value))

const currentKind = computed(() => ALL_KINDS.value.find(k => k.value === kind.value) ?? ALL_KINDS.value[0]!)

const filtered = computed(() => {
  const q = search.value.toLowerCase().trim()
  if (!q) return entities.value.slice(0, 50)
  return entities.value.filter(e => e.name.toLowerCase().includes(q)).slice(0, 50)
})

const routeMap: Record<string, string> = {
  npc: 'npcs', player: 'players', location: 'locations', item: 'items', lore: 'lore', encounter: 'encounters',
  faction: 'factions', monster: 'monsters',
}

async function loadEntities() {
  const cid = campaignStore.activeCampaignIdNumber
  if (!cid) return
  loading.value = true
  try {
    const route = routeMap[kind.value] ?? kind.value + 's'
    const query = kind.value === 'monster' ? `campaign_id=${cid}&limit=200` : `campaignId=${cid}`
    const result = await $fetch<unknown>(`/api/${route}?${query}`)
    if (kind.value === 'monster') {
      const list = Array.isArray(result) ? result : []
      entities.value = (list as Array<{ id: number, name: string, cr?: string, type?: string }>)
        .map(m => ({ id: m.id, uuid: `monster-${m.id}`, name: m.name, description: `CR ${m.cr ?? '?'} · ${m.type ?? 'Unknown'}` }))
      return
    }
    const list = Array.isArray(result) ? result : ((result as Record<string, unknown>)?.entities ?? (result as Record<string, unknown>)?.data ?? (result as Record<string, unknown>)?.items ?? (result as Record<string, unknown>)?.encounters ?? [])
    entities.value = Array.isArray(list) ? (list as Array<{ id: number, uuid: string, name: string, description?: string, image_url?: string }>).filter(Boolean) : []
  }
  catch { entities.value = [] }
  finally { loading.value = false }
}

watch([kind, internalOpen], ([, open]) => {
  if (open) {
    search.value = ''
    loadEntities()
  }
}, { immediate: false })

watch(internalOpen, (open) => {
  if (open) {
    if (props.initialKind) kind.value = props.initialKind
    loadEntities()
  }
})

function select(entity: { id: number, uuid: string, name: string, description?: string, image_url?: string }) {
  emit('select', kind.value, entity)
  internalOpen.value = false
}

function createNew() {
  emit('create', kind.value)
  internalOpen.value = false
}
</script>

<style scoped>
.entity-select-list { max-height: 320px; overflow-y: auto; }
</style>
