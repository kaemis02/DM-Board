<template>
  <v-dialog :model-value="modelValue" max-width="900" scrollable @update:model-value="$emit('update:modelValue', $event)">
    <v-card v-if="location">
      <v-card-title class="d-flex align-center pa-4">
        <v-avatar :size="64" class="mr-4">
          <v-img v-if="location.image_url" :src="`/uploads/${location.image_url}`" cover />
          <v-icon v-else icon="mdi-map-marker" size="32" />
        </v-avatar>
        <div class="flex-grow-1">
          <h2 class="text-headline-medium">{{ location.name }}</h2>
          <div v-if="location.metadata?.type" class="text-body-medium text-medium-emphasis">
            {{ $t(`locations.types.${location.metadata.type}`, location.metadata.type) }}
          </div>
        </div>
        <SharedPinButton v-if="location?.id" :entity-id="location.id" variant="icon" size="small" />
      </v-card-title>

      <v-divider />

      <!-- Tabs: primary (always visible) + secondary (shown only when they have data) -->
      <v-tabs v-model="currentTab" bg-color="surface" show-arrows>
        <v-tab value="overview">
          <v-icon start>mdi-information</v-icon>
          {{ $t('common.details') }}
        </v-tab>
        <v-tab value="documents">
          <v-icon start>mdi-file-document</v-icon>
          {{ $t('documents.title') }}
          <v-chip v-if="(counts?.documents || 0) + (counts?.images || 0)" size="x-small" class="ml-2">{{ (counts?.documents || 0) + (counts?.images || 0) }}</v-chip>
        </v-tab>
        <v-tab value="world">
          <v-icon start>mdi-earth</v-icon>
          {{ $t('common.world') }}
          <v-chip size="x-small" class="ml-2">{{ worldCount }}</v-chip>
        </v-tab>
        <v-tab v-if="linkedMap" value="map">
          <v-icon start>mdi-map</v-icon>
          {{ $t('locations.map') }}
        </v-tab>
      </v-tabs>

      <v-divider />

      <!-- Tab Content -->
      <v-card-text style="max-height: 600px; overflow-y: auto">
        <v-window v-model="currentTab">
          <!-- Overview Tab -->
          <v-window-item value="overview">
            <div class="pa-4">
              <!-- Breadcrumb Path -->
              <LocationBreadcrumb
                v-if="location.parent_entity_id"
                :location-id="location.id"
                class="mb-4"
              />

              <div v-if="location.description" class="mb-4">
                <h3 class="text-headline-small mb-2">
                  {{ $t('locations.description') }}
                </h3>
                <p class="text-body-large" style="white-space: pre-wrap">
                  {{ location.description }}
                </p>
              </div>

              <!-- Metadata Grid -->
              <v-row dense>
                <v-col v-if="location.metadata?.type" cols="12" sm="6">
                  <v-card variant="outlined" class="pa-3">
                    <div class="d-flex align-center">
                      <v-icon class="mr-3" color="primary">mdi-shape</v-icon>
                      <div>
                        <div class="text-body-small text-medium-emphasis">{{ $t('locations.type') }}</div>
                        <div class="font-weight-medium">{{ $t(`locations.types.${location.metadata.type}`, location.metadata.type) }}</div>
                      </div>
                    </div>
                  </v-card>
                </v-col>
                <v-col v-if="location.metadata?.region" cols="12" sm="6">
                  <v-card variant="outlined" class="pa-3">
                    <div class="d-flex align-center">
                      <v-icon class="mr-3" color="secondary">mdi-map</v-icon>
                      <div>
                        <div class="text-body-small text-medium-emphasis">{{ $t('locations.region') }}</div>
                        <div class="font-weight-medium">{{ location.metadata.region }}</div>
                      </div>
                    </div>
                  </v-card>
                </v-col>
                <v-col v-if="location.metadata?.notes" cols="12">
                  <v-card variant="outlined" class="pa-3">
                    <div class="d-flex align-start">
                      <v-icon class="mr-3 mt-1">mdi-note-text</v-icon>
                      <div>
                        <div class="text-body-small text-medium-emphasis">{{ $t('locations.notes') }}</div>
                        <div class="font-weight-medium" style="white-space: pre-wrap">{{ location.metadata.notes }}</div>
                      </div>
                    </div>
                  </v-card>
                </v-col>
              </v-row>
              <ReferenceRefDataLinksSection v-if="location" :entity-id="location.id" />
            </div>
          </v-window-item>

          <!-- World Tab -->
          <v-window-item value="world">
            <div class="d-flex flex-column pa-4" style="gap: 24px">
              <div>
                <div class="common-world-section-title">
                  <v-icon size="small" class="mr-2">mdi-account-group</v-icon>
                  {{ $t('npcs.title') }}
                  <v-chip v-if="npcs?.length" size="x-small" class="ml-2">{{ npcs.length }}</v-chip>
                </div>
                <EntityRelationsList
                  :entities="npcs || []"
                  :loading="loadingNpcs"
                  entity-type="npc"
                  :empty-message="$t('common.noLinkedNpcs')"
                  :show-relation-type="true"
                  :clickable="false"
                />
              </div>
              <div>
                <div class="common-world-section-title">
                  <v-icon size="small" class="mr-2">mdi-treasure-chest</v-icon>
                  {{ $t('items.title') }}
                  <v-chip v-if="items?.length" size="x-small" class="ml-2">{{ items.length }}</v-chip>
                </div>
                <EntityRelationsList
                  :entities="items || []"
                  :loading="loadingItems"
                  entity-type="item"
                  :empty-message="$t('common.noLinkedItems')"
                  :show-relation-type="true"
                  :clickable="false"
                />
              </div>
              <div>
                <div class="common-world-section-title">
                  <v-icon size="small" class="mr-2">mdi-shield-account</v-icon>
                  {{ $t('factions.title') }}
                  <v-chip v-if="counts?.factions" size="x-small" class="ml-2">{{ counts.factions }}</v-chip>
                </div>
                <EntityRelationsList
                  :entities="factions || []"
                  :loading="loadingFactions"
                  entity-type="faction"
                  :empty-message="$t('common.noLinkedFactions')"
                  :show-relation-type="true"
                  :clickable="false"
                  relation-type-translation-path="factions.locationTypes"
                />
              </div>
              <div>
                <div class="common-world-section-title">
                  <v-icon size="small" class="mr-2">mdi-book-open-variant</v-icon>
                  {{ $t('lore.title') }}
                  <v-chip v-if="counts?.lore" size="x-small" class="ml-2">{{ counts.lore }}</v-chip>
                </div>
                <EntityRelationsList
                  :entities="lore || []"
                  :loading="loadingLore"
                  entity-type="lore"
                  :empty-message="$t('common.noLinkedLore')"
                  :show-relation-type="false"
                  :clickable="false"
                />
              </div>
              <div>
                <div class="common-world-section-title">
                  <v-icon size="small" class="mr-2">mdi-account-star</v-icon>
                  {{ $t('players.title') }}
                  <v-chip v-if="counts?.players" size="x-small" class="ml-2">{{ counts.players }}</v-chip>
                </div>
                <EntityRelationsList
                  :entities="players || []"
                  :loading="loadingPlayers"
                  entity-type="player"
                  :empty-message="$t('common.noLinkedPlayers')"
                  :show-relation-type="true"
                  :clickable="false"
                  relation-type-translation-path="npcs.relationTypes"
                />
              </div>
            </div>
          </v-window-item>

          <!-- Documents Tab (read-only: same style as NPC/Item/Faction dialogs) -->
          <v-window-item value="documents">
            <div class="pa-4">
              <EntityDocuments
                v-if="location"
                :entity-id="location.id"
                entity-type="location"
                :images="images"
                readonly
              />
            </div>
          </v-window-item>

          <!-- Map Tab -->
          <v-window-item v-if="linkedMap" value="map">
            <div class="pa-4">
              <v-card variant="outlined" class="mb-4">
                <v-img
                  v-if="linkedMap.image_url"
                  :src="`/uploads/${linkedMap.image_url}`"
                  height="200"
                  cover
                  class="bg-grey-darken-3"
                />
                <v-card-title>{{ linkedMap.name }}</v-card-title>
                <v-card-subtitle v-if="linkedMap.description">{{ linkedMap.description }}</v-card-subtitle>
                <v-card-actions>
                  <v-btn
                    color="primary"
                    variant="flat"
                    prepend-icon="mdi-map"
                    :to="`/maps?mapId=${linkedMap.id}`"
                    @click="$emit('update:modelValue', false)"
                  >
                    {{ $t('locations.openMap') }}
                  </v-btn>
                </v-card-actions>
              </v-card>
            </div>
          </v-window-item>
        </v-window>
      </v-card-text>

      <v-divider />

      <v-card-actions>
        <v-btn variant="text" prepend-icon="mdi-pencil" @click="$emit('edit', location)">
          {{ $t('common.edit') }}
        </v-btn>
        <v-spacer />
        <v-btn variant="text" @click="$emit('update:modelValue', false)">
          {{ $t('common.close') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import EntityRelationsList from '~/components/shared/EntityRelationsList.vue'
import EntityDocuments from '~/components/shared/EntityDocuments.vue'
import type { CampaignMap } from '~~/types/map'

interface Location {
  id: number
  name: string
  description: string | null
  image_url?: string | null
  parent_entity_id?: number | null
  metadata: {
    type?: string
    region?: string
    notes?: string
  } | null
  created_at: string
  updated_at: string
}

interface Entity {
  id: number
  name: string
  description?: string | null
  relation_type?: string
  image_url?: string | null
  metadata?: Record<string, unknown> | null
}

interface LocationCounts {
  npcs: number
  lore: number
  images: number
  documents: number
  players: number
  factions: number
}

interface Document {
  id: number
  title: string
  content: string
}

interface Image {
  id: number
  image_url: string
  is_primary: boolean
}

interface Props {
  modelValue: boolean
  location: Location | null
  npcs?: Entity[]
  items?: Entity[]
  lore?: Entity[]
  players?: Entity[]
  factions?: Entity[]
  documents?: Document[]
  images?: Image[]
  counts?: LocationCounts | null
  loading?: boolean
  loadingNpcs?: boolean
  loadingItems?: boolean
  loadingLore?: boolean
  loadingPlayers?: boolean
  loadingFactions?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  npcs: () => [],
  items: () => [],
  lore: () => [],
  players: () => [],
  factions: () => [],
  documents: () => [],
  images: () => [],
  counts: null,
  loading: false,
  loadingNpcs: false,
  loadingItems: false,
  loadingLore: false,
  loadingPlayers: false,
  loadingFactions: false,
})

defineEmits<{
  'update:modelValue': [value: boolean]
  'edit': [location: Location]
  'preview-image': [image: Image]
}>()

const { t: _t } = useI18n() // Needed for $t in template

// Local tab state
const currentTab = ref('overview')

const worldCount = computed(() =>
  (props.counts?.npcs || 0)
  + (props.items?.length || 0)
  + (props.counts?.lore || 0)
  + (props.counts?.players || 0)
  + (props.counts?.factions || 0),
)

// Linked map (fetched when dialog opens for a location)
const linkedMap = ref<CampaignMap | null>(null)

async function fetchLinkedMap(locationId: number) {
  try {
    linkedMap.value = await $fetch<CampaignMap | null>(`/api/locations/${locationId}/map`)
  }
  catch {
    linkedMap.value = null
  }
}

// Reset tab and fetch linked map when dialog opens or location changes
watch(
  () => [props.modelValue, props.location?.id] as const,
  ([isOpen, locationId]) => {
    if (isOpen && locationId) {
      currentTab.value = 'overview'
      fetchLinkedMap(locationId)
    }
    else if (!isOpen) {
      linkedMap.value = null
    }
  },
)
</script>

<style scoped>
.common-world-section-title {
  display: flex;
  align-items: center;
  font-family: var(--dm-font-brand, 'Cinzel', Georgia, serif);
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--dm-accent, #c9a84c);
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  padding-bottom: 6px;
  margin-bottom: 10px;
}
</style>
