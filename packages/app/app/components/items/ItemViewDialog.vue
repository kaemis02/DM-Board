<template>
  <v-dialog :model-value="modelValue" max-width="900" scrollable @update:model-value="$emit('update:modelValue', $event)">
    <v-card v-if="item">
      <v-card-title class="d-flex align-center pa-4">
        <v-avatar :size="64" class="mr-4">
          <v-img v-if="item.image_url" :src="`/uploads/${item.image_url}`" cover />
          <v-icon v-else icon="mdi-treasure-chest" size="32" />
        </v-avatar>
        <div class="flex-grow-1">
          <h2 class="text-headline-medium">{{ item.name }}</h2>
          <div v-if="item.metadata?.type || item.metadata?.rarity" class="text-body-medium">
            <v-chip
              v-if="item.metadata?.rarity"
              :color="getRarityColor(item.metadata.rarity)"
              size="x-small"
              class="mr-1"
            >
              {{ $t(`items.rarities.${item.metadata.rarity}`) }}
            </v-chip>
            <span v-if="item.metadata?.type" class="text-medium-emphasis">
              {{ $t(`items.types.${item.metadata.type}`) }}
            </span>
          </div>
        </div>
        <SharedPinButton v-if="item?.id" :entity-id="item.id" variant="icon" size="small" />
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
              <!-- Type & Attunement -->
              <div v-if="item.metadata?.type || item.metadata?.attunement" class="mb-4">
                <v-chip v-if="item.metadata?.type" size="small" variant="tonal" class="mr-2">
                  {{ $t(`items.types.${item.metadata.type}`) }}
                </v-chip>
                <v-chip v-if="item.metadata?.attunement" size="small" color="purple">
                  {{ $t('items.requiresAttunement') }}
                </v-chip>
              </div>

              <!-- Description -->
              <div v-if="item.description" class="mb-4">
                <h3 class="text-headline-small mb-2">
                  {{ $t('items.description') }}
                </h3>
                <p class="text-body-large" style="white-space: pre-wrap">
                  {{ item.description }}
                </p>
              </div>

              <!-- Notes -->
              <div v-if="item.metadata?.notes" class="mb-4">
                <h3 class="text-headline-small mb-2">
                  {{ $t('items.notes') }}
                </h3>
                <p
                  class="text-body-large"
                  style="white-space: pre-wrap; max-height: 200px; overflow-y: auto"
                >
                  {{ item.metadata.notes }}
                </p>
              </div>

              <!-- Metadata Grid -->
              <v-row dense>
                <v-col v-if="item.metadata?.value" cols="12" sm="6">
                  <v-card variant="outlined" class="pa-3">
                    <div class="d-flex align-center">
                      <v-icon class="mr-3" color="amber">mdi-currency-usd</v-icon>
                      <div>
                        <div class="text-body-small text-medium-emphasis">{{ $t('items.value') }}</div>
                        <div class="font-weight-medium">{{ item.metadata.value }}</div>
                      </div>
                    </div>
                  </v-card>
                </v-col>
                <v-col v-if="item.metadata?.weight" cols="12" sm="6">
                  <v-card variant="outlined" class="pa-3">
                    <div class="d-flex align-center">
                      <v-icon class="mr-3" color="grey">mdi-weight</v-icon>
                      <div>
                        <div class="text-body-small text-medium-emphasis">{{ $t('items.weight') }}</div>
                        <div class="font-weight-medium">{{ item.metadata.weight }}</div>
                      </div>
                    </div>
                  </v-card>
                </v-col>
                <v-col v-if="item.metadata?.charges" cols="12" sm="6">
                  <v-card variant="outlined" class="pa-3">
                    <div class="d-flex align-center">
                      <v-icon class="mr-3" color="blue">mdi-lightning-bolt</v-icon>
                      <div>
                        <div class="text-body-small text-medium-emphasis">{{ $t('items.charges') }}</div>
                        <div class="font-weight-medium">{{ item.metadata.charges }}</div>
                      </div>
                    </div>
                  </v-card>
                </v-col>
                <v-col v-if="item.metadata?.properties" cols="12" sm="6">
                  <v-card variant="outlined" class="pa-3">
                    <div class="d-flex align-center">
                      <v-icon class="mr-3" color="primary">mdi-star</v-icon>
                      <div>
                        <div class="text-body-small text-medium-emphasis">{{ $t('items.properties') }}</div>
                        <div class="font-weight-medium">{{ item.metadata.properties }}</div>
                      </div>
                    </div>
                  </v-card>
                </v-col>
              </v-row>

              <SharedEntityBacklinks v-if="item" :entity-id="item.id" />
              <ReferenceRefDataLinksSection v-if="item" :entity-id="item.id" />
            </div>
          </v-window-item>

          <!-- World Tab -->
          <v-window-item value="world">
            <div class="d-flex flex-column pa-4" style="gap: 24px">
              <div>
                <div class="common-world-section-title">
                  <v-icon size="small" class="mr-2">mdi-account-group</v-icon>
                  {{ $t('npcs.title') }}
                  <v-chip v-if="counts?.owners" size="x-small" class="ml-2">{{ counts.owners }}</v-chip>
                </div>
                <EntityRelationsList
                  :entities="owners || []"
                  :loading="loadingOwners"
                  entity-type="npc"
                  :empty-message="$t('common.noLinkedNpcs')"
                  :show-relation-type="true"
                  relation-type-translation-path="items.ownerRelationTypes"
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
                  relation-type-translation-path="players.relationTypes"
                  :clickable="false"
                />
              </div>
            </div>
          </v-window-item>

          <!-- Documents Tab -->
          <v-window-item value="documents">
            <div class="pa-4">
              <EntityDocuments
                v-if="item"
                :entity-id="item.id"
                :images="images"
                readonly
              />
            </div>
          </v-window-item>
        </v-window>
      </v-card-text>

      <v-divider />

      <v-card-actions>
        <v-btn variant="text" prepend-icon="mdi-pencil" @click="$emit('edit', item)">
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
import EntityDocumentsView from '~/components/shared/EntityDocumentsView.vue'
import EntityDocuments from '~/components/shared/EntityDocuments.vue'
import EntityImageGalleryView from '~/components/shared/EntityImageGalleryView.vue'

interface Item {
  id: number
  name: string
  description: string | null
  image_url?: string | null
  metadata: {
    type?: string | null
    rarity?: string | null
    value?: number | null
    weight?: number | null
    charges?: string
    properties?: string
    attunement?: boolean
    damage?: string
    armor_class?: number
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

interface ItemCounts {
  owners: number
  locations: number
  factions: number
  lore: number
  players: number
  documents: number
  images: number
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
  item: Item | null
  owners?: Entity[]
  locations?: Entity[]
  factions?: Entity[]
  lore?: Entity[]
  players?: Entity[]
  documents?: Document[]
  images?: Image[]
  counts?: ItemCounts | null
  loading?: boolean
  loadingOwners?: boolean
  loadingLocations?: boolean
  loadingFactions?: boolean
  loadingLore?: boolean
  loadingPlayers?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  owners: () => [],
  locations: () => [],
  factions: () => [],
  lore: () => [],
  players: () => [],
  documents: () => [],
  images: () => [],
  counts: null,
  loading: false,
  loadingOwners: false,
  loadingLocations: false,
  loadingFactions: false,
  loadingLore: false,
  loadingPlayers: false,
})

defineEmits<{
  'update:modelValue': [value: boolean]
  'edit': [item: Item]
  'preview-image': [image: Image]
}>()

const { t: _t } = useI18n() // Needed for $t in template

// Local tab state
const currentTab = ref('overview')

const worldCount = computed(() =>
  (props.counts?.owners || 0)
  + (props.counts?.locations || 0)
  + (props.counts?.factions || 0)
  + (props.counts?.lore || 0)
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

// Helper function for rarity colors
function getRarityColor(rarity: string) {
  const colors: Record<string, string> = {
    common: 'grey',
    uncommon: 'green',
    rare: 'blue',
    very_rare: 'purple',
    legendary: 'orange',
    artifact: 'red',
  }
  return colors[rarity] || 'grey'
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
