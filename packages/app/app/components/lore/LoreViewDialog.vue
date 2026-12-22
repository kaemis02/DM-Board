<template>
  <v-dialog :model-value="modelValue" max-width="900" scrollable @update:model-value="$emit('update:modelValue', $event)">
    <v-card v-if="lore">
      <!-- Header with Avatar & Name -->
      <v-card-title class="d-flex align-center pa-4">
        <v-avatar :size="64" class="mr-4">
          <v-img v-if="lore.image_url" :src="`/uploads/${lore.image_url}`" cover />
          <v-icon v-else icon="mdi-book-open-variant" size="32" />
        </v-avatar>
        <div class="flex-grow-1">
          <div class="text-headline-medium">{{ lore.name }}</div>
          <div v-if="lore.metadata?.type" class="mt-1">
            <v-chip :color="getTypeColor(lore.metadata.type)" size="small">
              {{ $t(`lore.types.${lore.metadata.type}`) }}
            </v-chip>
          </div>
        </div>
        <SharedPinButton v-if="lore?.id" :entity-id="lore.id" variant="icon" size="small" />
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
          <v-chip v-if="worldCount > 0" size="x-small" class="ml-2">{{ worldCount }}</v-chip>
        </v-tab>
      </v-tabs>

      <v-divider />

      <!-- Tab Content -->
      <v-card-text style="max-height: 600px; overflow-y: auto">
        <v-window v-model="currentTab">
          <!-- Overview Tab -->
          <v-window-item value="overview">
            <div class="pa-4">
              <!-- Date Card -->
              <v-card v-if="lore.metadata?.date" variant="tonal" class="mb-4">
                <v-card-text>
                  <div class="text-body-small text-medium-emphasis mb-1">
                    {{ $t('lore.date') }}
                  </div>
                  <div class="d-flex align-center">
                    <v-icon icon="mdi-calendar" size="small" class="mr-2" />
                    {{ lore.metadata.date }}
                  </div>
                </v-card-text>
              </v-card>

              <!-- Description -->
              <v-card v-if="lore.description" variant="tonal">
                <v-card-text>
                  <div class="text-body-small text-medium-emphasis mb-2">
                    {{ $t('lore.description') }}
                  </div>
                  <div class="text-body-large" style="white-space: pre-wrap">
                    {{ lore.description }}
                  </div>
                </v-card-text>
              </v-card>

              <!-- Empty state if no data -->
              <div
                v-if="!lore.description && !lore.metadata?.date"
                class="text-center py-8 text-medium-emphasis"
              >
                {{ $t('common.noDetails') }}
              </div>

              <SharedEntityBacklinks v-if="lore" :entity-id="lore.id" />
              <ReferenceRefDataLinksSection v-if="lore" :entity-id="lore.id" />
            </div>
          </v-window-item>

          <!-- World Tab -->
          <v-window-item value="world">
            <div class="d-flex flex-column pa-4" style="gap: 24px">
              <div>
                <div class="common-world-section-title">
                  <v-icon size="small" class="mr-2">mdi-account-group</v-icon>
                  {{ $t('npcs.title') }}
                  <v-chip v-if="counts?.npcs" size="x-small" class="ml-2">{{ counts.npcs }}</v-chip>
                </div>
                <EntityRelationsList
                  :entities="npcs || []"
                  :loading="loadingNpcs"
                  entity-type="npc"
                  :empty-message="$t('common.noLinkedNpcs')"
                  :show-relation-type="false"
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
                  :show-relation-type="false"
                  :clickable="false"
                />
              </div>
              <div>
                <div class="common-world-section-title">
                  <v-icon size="small" class="mr-2">mdi-treasure-chest</v-icon>
                  {{ $t('items.title') }}
                  <v-chip v-if="counts?.items" size="x-small" class="ml-2">{{ counts.items }}</v-chip>
                </div>
                <EntityRelationsList
                  :entities="items || []"
                  :loading="loadingItems"
                  entity-type="item"
                  :empty-message="$t('common.noLinkedItems')"
                  :show-relation-type="false"
                  :clickable="false"
                />
              </div>
              <div>
                <div class="common-world-section-title">
                  <v-icon size="small" class="mr-2">mdi-map-marker</v-icon>
                  {{ $t('locations.title') }}
                  <v-chip v-if="counts?.locations" size="x-small" class="ml-2">{{ counts.locations }}</v-chip>
                </div>
                <EntityRelationsList
                  :entities="locations || []"
                  :loading="loadingLocations"
                  entity-type="location"
                  :empty-message="$t('common.noLinkedLocations')"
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
                  :show-relation-type="false"
                  :clickable="false"
                />
              </div>
            </div>
          </v-window-item>

          <!-- Documents Tab (unified: images + documents) -->
          <v-window-item value="documents">
            <div class="pa-4">
              <EntityDocuments
                v-if="lore"
                :entity-id="lore.id"
                :images="images"
                readonly
              />
            </div>
          </v-window-item>
        </v-window>
      </v-card-text>

      <v-divider />

      <v-card-actions>
        <v-btn variant="text" prepend-icon="mdi-pencil" @click="$emit('edit', lore)">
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
import type { Lore } from '../../../types/lore'
import EntityRelationsList from '~/components/shared/EntityRelationsList.vue'
import EntityDocumentsView from '~/components/shared/EntityDocumentsView.vue'
import EntityDocuments from '~/components/shared/EntityDocuments.vue'
import EntityImageGalleryView from '~/components/shared/EntityImageGalleryView.vue'

interface Entity {
  id: number
  name: string
  description?: string | null
  image_url?: string | null
}

interface Image {
  id: number
  image_url: string
  is_primary: boolean
}

interface Document {
  id: number
  title: string
  content: string
}

interface LoreCounts {
  npcs: number
  items: number
  factions: number
  locations: number
  players: number
  documents: number
  images: number
}

interface Props {
  modelValue: boolean
  lore: Lore | null
  npcs?: Entity[]
  items?: Entity[]
  factions?: Entity[]
  locations?: Entity[]
  players?: Entity[]
  documents?: Document[]
  images?: Image[]
  counts?: LoreCounts | null
  loading?: boolean
  loadingNpcs?: boolean
  loadingItems?: boolean
  loadingFactions?: boolean
  loadingLocations?: boolean
  loadingPlayers?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  npcs: () => [],
  items: () => [],
  factions: () => [],
  locations: () => [],
  players: () => [],
  documents: () => [],
  images: () => [],
  counts: null,
  loading: false,
  loadingNpcs: false,
  loadingItems: false,
  loadingFactions: false,
  loadingLocations: false,
  loadingPlayers: false,
})

defineEmits<{
  'update:modelValue': [value: boolean]
  'edit': [lore: Lore]
  'preview-image': [imageUrl: string, title: string]
}>()

const { t: _t } = useI18n()

// Local tab state
const currentTab = ref('overview')

const worldCount = computed(() =>
  (props.counts?.npcs || 0)
  + (props.counts?.items || 0)
  + (props.counts?.factions || 0)
  + (props.counts?.locations || 0)
  + (props.counts?.players || 0),
)

// Reset tab when dialog opens
watch(
  () => props.modelValue,
  (isOpen) => {
    if (isOpen) {
      currentTab.value = 'overview'
    }
  },
)

// Helper function for type colors
function getTypeColor(type: string) {
  const colors: Record<string, string> = {
    myth: 'purple',
    legend: 'orange',
    history: 'blue',
    rumor: 'grey',
    prophecy: 'amber',
    secret: 'red',
  }
  return colors[type] || 'grey'
}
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
