<template>
  <v-menu
    v-model="internalShow"
    :style="menuStyle"
    :close-on-content-click="false"
    location="bottom start"
    origin="top start"
  >
    <v-list density="compact" nav elevation="8" min-width="180">
      <template v-for="config in linkConfigs" :key="config.targetType">
        <v-list-item class="px-2">
          <template #prepend>
            <v-icon :icon="config.icon" size="small" class="mr-2" />
          </template>
          <v-list-item-title class="text-body-medium">{{ $t(config.labelKey) }}</v-list-item-title>
          <template #append>
            <v-icon icon="mdi-chevron-right" size="small" />
          </template>

          <!-- Submenu with real entities -->
          <v-menu
            activator="parent"
            location="end"
            open-on-hover
            :open-delay="80"
            :close-delay="100"
          >
            <v-list density="compact" nav elevation="8" min-width="200" max-width="280">
              <!-- Loading -->
              <v-list-item v-if="entityLoading[config.targetType]" disabled class="px-3">
                <div class="d-flex align-center ga-2 py-1">
                  <v-progress-circular indeterminate size="14" width="2" color="primary" />
                  <span class="text-body-small text-medium-emphasis">{{ $t('common.loading') }}</span>
                </div>
              </v-list-item>

              <!-- Empty: funny message -->
              <v-list-item v-else-if="!entityLists[config.targetType]?.length" disabled class="px-3">
                <v-list-item-title class="text-body-small text-medium-emphasis fst-italic">
                  {{ emptyMessage(config.targetType) }}
                </v-list-item-title>
              </v-list-item>

              <!-- Entities (with optional search) -->
              <template v-else>
                <v-list-item v-if="(entityLists[config.targetType]?.length ?? 0) > 8" class="px-2 pb-0">
                  <v-text-field
                    v-model="entitySearch[config.targetType]"
                    :placeholder="$t('quickLink.searchPlaceholder')"
                    prepend-inner-icon="mdi-magnify"
                    density="compact"
                    variant="outlined"
                    hide-details
                    class="entity-search-field"
                    @click.stop
                    @keydown.stop
                  />
                </v-list-item>
                <div class="entity-scroll-list">
                  <v-list-item
                    v-for="entity in filteredEntities(config.targetType)"
                    :key="entity.id"
                    class="px-3"
                    min-height="36"
                    @click="selectEntity(config, entity)"
                  >
                    <template #prepend>
                      <v-avatar size="22" :color="typeAvatarColor(config.targetType)" class="mr-2">
                        <v-img v-if="entity.image_url" :src="`/uploads/${entity.image_url}`" cover />
                        <v-icon v-else :icon="config.icon" size="12" />
                      </v-avatar>
                    </template>
                    <v-list-item-title class="text-body-medium text-truncate">{{ entity.name }}</v-list-item-title>
                  </v-list-item>
                </div>
              </template>
            </v-list>
          </v-menu>
        </v-list-item>
      </template>
    </v-list>
  </v-menu>
</template>

<script setup lang="ts">
import { QUICK_LINK_CONFIG, type QuickLinkTargetConfig, type SourceEntityType } from '~~/types/quick-link'

const { t } = useI18n()
const campaignStore = useCampaignStore()

interface Props {
  modelValue: boolean
  position: { x: number, y: number }
  sourceEntity: { id: number, name: string }
  sourceType: SourceEntityType
}

interface EntityItem {
  id: number
  name: string
  image_url?: string | null
}

const props = defineProps<Props>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  'select': [payload: { targetType: string, relationType: string, entityId?: number, entityName?: string }]
}>()

const internalShow = computed({
  get: () => props.modelValue,
  set: value => emit('update:modelValue', value),
})

const menuStyle = computed(() => ({
  position: 'fixed' as const,
  left: `${props.position.x}px`,
  top: `${props.position.y}px`,
  zIndex: 2000,
}))

const linkConfigs = computed(() => QUICK_LINK_CONFIG[props.sourceType] || [])

// Per-type entity state
const entityLists = reactive<Record<string, EntityItem[]>>({})
const entityLoading = reactive<Record<string, boolean>>({})
const entitySearch = reactive<Record<string, string>>({})

const ENTITY_ENDPOINTS: Record<string, string> = {
  NPC: '/api/npcs',
  Location: '/api/locations',
  Item: '/api/items',
  Faction: '/api/factions',
  Lore: '/api/lore',
  Player: '/api/players',
}

const AVATAR_COLORS: Record<string, string> = {
  NPC: 'blue',
  Location: 'green',
  Item: 'orange',
  Faction: 'purple',
  Lore: 'brown',
  Player: 'cyan',
}

function typeAvatarColor(type: string): string {
  return AVATAR_COLORS[type] ?? 'grey'
}

// Load entities for all configured types when menu opens
watch(internalShow, async (visible) => {
  if (!visible || !campaignStore.activeCampaignId) return
  const types = linkConfigs.value.map(c => c.targetType)
  await Promise.all(types.map(type => loadEntityList(type)))
})

async function loadEntityList(targetType: string) {
  if (entityLoading[targetType] || !campaignStore.activeCampaignId) return
  entityLoading[targetType] = true
  try {
    const endpoint = ENTITY_ENDPOINTS[targetType]
    if (!endpoint) return
    const data = await $fetch<EntityItem[]>(endpoint, {
      query: { campaignId: campaignStore.activeCampaignId },
    })
    // Filter out the source entity itself
    entityLists[targetType] = data.filter(e => e.id !== props.sourceEntity.id)
  }
  catch {
    entityLists[targetType] = []
  }
  finally {
    entityLoading[targetType] = false
  }
}

function filteredEntities(targetType: string): EntityItem[] {
  const list = entityLists[targetType] ?? []
  const q = (entitySearch[targetType] ?? '').toLowerCase().trim()
  if (!q) return list.slice(0, 20)
  return list.filter(e => e.name.toLowerCase().includes(q)).slice(0, 20)
}

const EMPTY_MESSAGES: Record<string, { en: string, es: string }> = {
  NPC: { en: 'Crickets chirping…', es: 'Grillos cantando…' },
  Location: { en: 'No lands charted here yet.', es: 'Ningún lugar en el mapa… todavía.' },
  Item: { en: 'The loot bag is empty.', es: 'La bolsa del botín está vacía.' },
  Faction: { en: 'No factions to speak of.', es: 'Aquí no hay nadie… todavía.' },
  Lore: { en: 'The library is empty.', es: 'El archivo está vacío.' },
  Player: { en: 'No adventurers found.', es: 'Ningún aventurero por aquí.' },
}

function emptyMessage(targetType: string): string {
  const locale = useI18n().locale.value
  const msgs = EMPTY_MESSAGES[targetType]
  if (!msgs) return t('common.noResults')
  return locale === 'es' ? msgs.es : msgs.en
}

function selectEntity(config: QuickLinkTargetConfig, entity: EntityItem) {
  // Use the first relation type as default for direct selection
  const defaultRelationType = config.relationTypes[0] ?? 'related'
  emit('select', {
    targetType: config.targetType,
    relationType: defaultRelationType,
    entityId: entity.id,
    entityName: entity.name,
  })
  internalShow.value = false
}
</script>

<style scoped>
.entity-scroll-list {
  max-height: 240px;
  overflow-y: auto;
}
.entity-search-field {
  font-size: 0.82rem;
}
.fst-italic {
  font-style: italic;
}
</style>
