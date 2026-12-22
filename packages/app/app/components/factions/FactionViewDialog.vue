<template>
  <v-dialog v-model="internalShow" max-width="900" scrollable>
    <v-card v-if="faction">
      <!-- Header with Avatar & Name -->
      <v-card-title class="d-flex align-center pa-4">
        <v-avatar :size="64" class="mr-4">
          <v-img v-if="faction.image_url" :src="`/uploads/${faction.image_url}`" cover />
          <v-icon v-else icon="mdi-shield-account" size="32" />
        </v-avatar>
        <div class="flex-grow-1">
          <h2 class="text-headline-medium">{{ faction.name }}</h2>
          <div v-if="faction.leader_name" class="text-body-medium text-medium-emphasis">
            {{ $t('factions.leader') }}: {{ faction.leader_name }}
          </div>
        </div>
        <SharedPinButton v-if="faction?.id" :entity-id="faction.id" variant="icon" size="small" />
      </v-card-title>

      <v-divider />

      <!-- Tabs: primary (always visible) + secondary (shown only when they have data) -->
      <v-tabs v-model="activeTab" bg-color="surface" show-arrows>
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
        <v-window v-model="activeTab">
          <!-- Overview Tab -->
          <v-window-item value="overview">
            <div class="pa-4">
              <!-- Type & Alignment -->
              <div v-if="faction.metadata?.type || faction.metadata?.alignment" class="mb-4">
                <v-chip
                  v-if="faction.metadata?.type"
                  :prepend-icon="getTypeIcon(faction.metadata.type)"
                  size="small"
                  color="primary"
                  variant="tonal"
                  class="mr-2"
                >
                  {{ $t(`factions.types.${faction.metadata.type}`) }}
                </v-chip>
                <v-chip
                  v-if="faction.metadata?.alignment"
                  :prepend-icon="getAlignmentIcon(faction.metadata.alignment)"
                  :color="getAlignmentColor(faction.metadata.alignment)"
                  size="small"
                  variant="flat"
                >
                  {{ $t(`factions.alignments.${faction.metadata.alignment}`) }}
                </v-chip>
              </div>

              <!-- Description -->
              <div v-if="faction.description" class="mb-6">
                <h3 class="text-title-medium font-weight-bold mb-2">
                  {{ $t('factions.description') }}
                </h3>
                <p class="text-body-medium" style="white-space: pre-wrap">{{ faction.description }}</p>
              </div>

              <!-- Metadata Grid -->
              <v-row dense>
                <v-col v-if="faction.metadata?.headquarters" cols="12" sm="6">
                  <v-card variant="outlined" class="pa-3">
                    <div class="d-flex align-center">
                      <v-icon class="mr-3" color="primary">mdi-home-city</v-icon>
                      <div>
                        <div class="text-body-small text-medium-emphasis">
                          {{ $t('factions.headquarters') }}
                        </div>
                        <div class="font-weight-medium">{{ faction.metadata.headquarters }}</div>
                      </div>
                    </div>
                  </v-card>
                </v-col>
                <v-col v-if="faction.metadata?.goals" cols="12">
                  <v-card variant="outlined" class="pa-3">
                    <div class="d-flex align-start">
                      <v-icon class="mr-3 mt-1" color="secondary">mdi-target</v-icon>
                      <div>
                        <div class="text-body-small text-medium-emphasis">
                          {{ $t('factions.goals') }}
                        </div>
                        <div class="font-weight-medium" style="white-space: pre-wrap">{{ faction.metadata.goals }}</div>
                      </div>
                    </div>
                  </v-card>
                </v-col>
                <v-col v-if="faction.metadata?.notes" cols="12">
                  <v-card variant="outlined" class="pa-3">
                    <div class="d-flex align-start">
                      <v-icon class="mr-3 mt-1">mdi-note-text</v-icon>
                      <div>
                        <div class="text-body-small text-medium-emphasis">
                          {{ $t('factions.notes') }}
                        </div>
                        <div class="font-weight-medium" style="white-space: pre-wrap">{{ faction.metadata.notes }}</div>
                      </div>
                    </div>
                  </v-card>
                </v-col>
              </v-row>

              <SharedEntityBacklinks v-if="faction" :entity-id="faction.id" />
              <ReferenceRefDataLinksSection v-if="faction" :entity-id="faction.id" />
            </div>
          </v-window-item>

          <!-- World Tab -->
          <v-window-item value="world">
            <div class="d-flex flex-column pa-4" style="gap: 24px">
              <div>
                <div class="common-world-section-title">
                  <v-icon size="small" class="mr-2">mdi-account-group</v-icon>
                  {{ $t('factions.members') }}
                  <v-chip v-if="members.length" size="x-small" class="ml-2">{{ members.length }}</v-chip>
                </div>
                <EntityRelationsList
                  :entities="members"
                  :loading="loading"
                  entity-type="npc"
                  :empty-message="$t('common.noLinkedNpcs')"
                  :show-relation-type="false"
                  :clickable="false"
                />
              </div>
              <div>
                <div class="common-world-section-title">
                  <v-icon size="small" class="mr-2">mdi-treasure-chest</v-icon>
                  {{ $t('items.title') }}
                  <v-chip v-if="items.length" size="x-small" class="ml-2">{{ items.length }}</v-chip>
                </div>
                <EntityRelationsList
                  :entities="items"
                  :loading="loading"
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
                  <v-chip v-if="locations.length" size="x-small" class="ml-2">{{ locations.length }}</v-chip>
                </div>
                <EntityRelationsList
                  :entities="locations"
                  :loading="loading"
                  entity-type="location"
                  :empty-message="$t('common.noLinkedLocations')"
                  :show-relation-type="false"
                  :clickable="false"
                />
              </div>
              <div>
                <div class="common-world-section-title">
                  <v-icon size="small" class="mr-2">mdi-book-open-variant</v-icon>
                  {{ $t('lore.title') }}
                  <v-chip v-if="loreEntries.length" size="x-small" class="ml-2">{{ loreEntries.length }}</v-chip>
                </div>
                <EntityRelationsList
                  :entities="loreEntries"
                  :loading="loading"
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
                  <v-chip v-if="players.length" size="x-small" class="ml-2">{{ players.length }}</v-chip>
                </div>
                <EntityRelationsList
                  :entities="players"
                  :loading="loading"
                  entity-type="player"
                  :empty-message="$t('common.noLinkedPlayers')"
                  :show-relation-type="false"
                  :clickable="false"
                />
              </div>
              <div>
                <div class="common-world-section-title">
                  <v-icon size="small" class="mr-2">mdi-handshake</v-icon>
                  {{ $t('factions.factionRelations') }}
                  <v-chip v-if="factionRelations.length" size="x-small" class="ml-2">{{ factionRelations.length }}</v-chip>
                </div>
                <EntityRelationsList
                  :entities="factionRelations"
                  :loading="loading"
                  entity-type="faction"
                  :empty-message="$t('factions.noFactionRelations')"
                  :show-relation-type="true"
                  :clickable="false"
                />
              </div>
            </div>
          </v-window-item>

          <!-- Documents Tab (unified: images + documents) -->
          <v-window-item value="documents">
            <div class="pa-4">
              <EntityDocuments
                v-if="faction"
                :entity-id="faction.id"
                :images="images"
                readonly
              />
            </div>
          </v-window-item>
        </v-window>
      </v-card-text>

      <v-divider />

      <!-- Footer Actions -->
      <v-card-actions>
        <v-btn variant="text" prepend-icon="mdi-pencil" @click="$emit('edit', faction)">
          {{ $t('common.edit') }}
        </v-btn>
        <v-spacer />
        <v-btn variant="text" @click="close">
          {{ $t('common.close') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import type { Faction, FactionCounts } from '~~/types/faction'
import EntityRelationsList from '~/components/shared/EntityRelationsList.vue'
import EntityDocumentsView from '~/components/shared/EntityDocumentsView.vue'
import EntityDocuments from '~/components/shared/EntityDocuments.vue'
import EntityImageGalleryView from '~/components/shared/EntityImageGalleryView.vue'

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

interface Props {
  modelValue: boolean
  faction: Faction | null
}

const props = defineProps<Props>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  'edit': [faction: Faction]
  'preview-image': [imageUrl: string, title: string]
}>()

const internalShow = computed({
  get: () => props.modelValue,
  set: value => emit('update:modelValue', value),
})

const activeTab = ref('overview')
const loading = ref(false)

const worldCount = computed(() =>
  members.value.length
  + items.value.length
  + locations.value.length
  + loreEntries.value.length
  + players.value.length
  + factionRelations.value.length,
)

// Use reactive counts from composable (updated by EditDialog via setCounts)
const { getCounts, setCounts } = useFactionCounts()
const counts = computed(() => (props.faction ? getCounts(props.faction.id) || props.faction._counts : null))

// Data refs
const members = ref<
  Array<{ id: number, name: string, description: string | null, image_url: string | null }>
>([])
const items = ref<
  Array<{ id: number, name: string, description: string | null, image_url: string | null }>
>([])
const locations = ref<
  Array<{ id: number, name: string, description: string | null, image_url: string | null }>
>([])
const loreEntries = ref<
  Array<{ id: number, name: string, description: string | null, image_url: string | null }>
>([])
const players = ref<
  Array<{ id: number, name: string, description: string | null, image_url: string | null }>
>([])
const factionRelations = ref<
  Array<{ id: number, name: string, description: string | null, image_url: string | null, relation_type: string }>
>([])
const documents = ref<Document[]>([])
const images = ref<Image[]>([])

// Load data when faction changes OR dialog becomes visible (to refresh after edit)
watch(
  () => [props.modelValue, props.faction?.id] as const,
  async ([isVisible, newFactionId]) => {
    if (isVisible && newFactionId) {
      loading.value = true
      try {
        const [countsData, membersData, itemsData, locationsData, loreData, playersData, relationsData, documentsData, imagesData]
          = await Promise.all([
            $fetch<FactionCounts>(`/api/factions/${newFactionId}/counts`),
            $fetch<typeof members.value>(`/api/entities/${newFactionId}/related/npcs`).catch(() => []),
            $fetch<typeof items.value>(`/api/entities/${newFactionId}/related/items`).catch(() => []),
            $fetch<typeof locations.value>(`/api/entities/${newFactionId}/related/locations`).catch(
              () => [],
            ),
            $fetch<typeof loreEntries.value>(`/api/entities/${newFactionId}/related/lore`).catch(
              () => [],
            ),
            $fetch<typeof players.value>(`/api/entities/${newFactionId}/related/players`).catch(
              () => [],
            ),
            $fetch<Array<{ id: number, related_faction_id: number, related_faction_name: string, image_url: string | null, relation_type: string }>>(`/api/factions/${newFactionId}/relations`).catch(() => []),
            $fetch<Document[]>(`/api/entities/${newFactionId}/documents`, { query: { exclude_type: 'character_sheet' } }).catch(() => []),
            $fetch<Image[]>(`/api/entity-images/${newFactionId}`).catch(() => []),
          ])

        // Update global counts so they're reactive everywhere
        setCounts(newFactionId, countsData)
        members.value = membersData
        items.value = itemsData
        locations.value = locationsData
        loreEntries.value = loreData
        players.value = playersData
        factionRelations.value = relationsData.map(r => ({
          id: r.related_faction_id,
          name: r.related_faction_name,
          description: null,
          image_url: r.image_url,
          relation_type: r.relation_type,
        }))
        documents.value = documentsData
        images.value = imagesData
      }
      catch (error) {
        console.error('Failed to load faction data:', error)
      }
      finally {
        loading.value = false
      }
    }
  },
  { immediate: true },
)

function close() {
  emit('update:modelValue', false)
  // Reset tab when closing
  activeTab.value = 'overview'
}

// Helper functions for icons and colors
function getTypeIcon(type: string): string {
  const icons: Record<string, string> = {
    guild: 'mdi-hammer-wrench',
    government: 'mdi-bank',
    military: 'mdi-sword-cross',
    criminal: 'mdi-skull',
    religious: 'mdi-church',
    merchant: 'mdi-cart',
    arcane: 'mdi-wizard-hat',
    secret: 'mdi-eye-off',
    mercenary: 'mdi-sword',
    noble: 'mdi-crown',
  }
  return icons[type] || 'mdi-shield-account'
}

function getAlignmentIcon(alignment: string): string {
  const icons: Record<string, string> = {
    lawful_good: 'mdi-shield-check',
    neutral_good: 'mdi-heart',
    chaotic_good: 'mdi-hand-heart',
    lawful_neutral: 'mdi-scale-balance',
    true_neutral: 'mdi-minus-circle',
    chaotic_neutral: 'mdi-dice-multiple',
    lawful_evil: 'mdi-gavel',
    neutral_evil: 'mdi-skull',
    chaotic_evil: 'mdi-fire',
  }
  return icons[alignment] || 'mdi-help'
}

function getAlignmentColor(alignment: string): string {
  const colors: Record<string, string> = {
    lawful_good: 'blue',
    neutral_good: 'green',
    chaotic_good: 'cyan',
    lawful_neutral: 'grey',
    true_neutral: 'grey-darken-2',
    chaotic_neutral: 'orange',
    lawful_evil: 'red-darken-2',
    neutral_evil: 'red',
    chaotic_evil: 'red-darken-4',
  }
  return colors[alignment] || 'grey'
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
