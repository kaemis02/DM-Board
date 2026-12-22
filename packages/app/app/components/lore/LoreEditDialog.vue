<template>
  <v-dialog v-model="internalShow" max-width="900" scrollable persistent>
    <v-card class="d-flex flex-column" style="max-height: 90vh">
      <!-- Loading State -->
      <template v-if="loading">
        <v-card-text class="d-flex justify-center align-center" style="min-height: 300px">
          <v-progress-circular indeterminate color="primary" size="64" />
        </v-card-text>
      </template>

      <!-- Content -->
      <template v-else>
        <v-card-title class="d-flex align-center flex-shrink-0">
          {{ lore ? $t('lore.edit') : $t('lore.create') }}
          <v-spacer />
          <SharedPinButton v-if="lore?.id" :entity-id="lore.id" variant="icon" />
        </v-card-title>

        <v-tabs v-if="lore" v-model="activeTab" class="mb-4 flex-shrink-0" show-arrows>
          <v-tab value="details">
            <v-icon start>mdi-book-open-variant</v-icon>
            {{ $t('common.details') }}
          </v-tab>
          <v-tab value="documents">
            <v-icon start>mdi-file-document</v-icon>
            {{ $t('documents.title') }}
            <v-chip v-if="counts.images + counts.documents > 0" size="x-small" class="ml-2">{{ counts.images + counts.documents }}</v-chip>
          </v-tab>
          <v-tab value="world">
            <v-icon start>mdi-earth</v-icon>
            {{ $t('common.world') }}
            <v-chip v-if="counts.npcs + counts.factions + counts.items + counts.locations + counts.players > 0" size="x-small" class="ml-2">{{ counts.npcs + counts.factions + counts.items + counts.locations + counts.players }}</v-chip>
          </v-tab>
        </v-tabs>

        <v-card-text class="flex-grow-1 overflow-y-auto">
          <v-tabs-window v-if="lore" v-model="activeTab">
            <!-- Details Tab -->
            <v-tabs-window-item value="details">
              <v-text-field
                v-model="form.name"
                :label="$t('lore.name')"
                :rules="[(v: string) => !!v || $t('lore.nameRequired')]"
                variant="outlined"
                class="mb-4"
              />

              <v-select
                v-model="form.type"
                :label="$t('lore.type')"
                :placeholder="$t('lore.typePlaceholder')"
                :items="loreTypeItems"
                variant="outlined"
                clearable
                class="mb-4"
              />

              <v-text-field
                v-model="form.date"
                :label="$t('lore.date')"
                :placeholder="$t('lore.datePlaceholder')"
                variant="outlined"
                type="date"
                class="mb-4"
              />

              <v-textarea
                v-model="form.description"
                :label="$t('lore.description')"
                variant="outlined"
                rows="5"
                auto-grow
                class="mb-4"
              />

              <v-combobox
                v-model="form.tags"
                :label="$t('common.tags')"
                variant="outlined"
                multiple
                chips
                closable-chips
                density="compact"
                class="mb-4"
              />

              <v-divider class="my-4" />

              <!-- Current Location with Map Sync -->
              <LocationSelectWithMap
                v-model="form.location_id"
                :label="$t('lore.currentLocation')"
                @update:map-sync="mapSyncData = $event"
              />
            </v-tabs-window-item>

            <!-- Documents Tab (images + documents merged) -->
            <v-tabs-window-item value="documents">
              <EntityDocuments
                v-if="lore"
                :entity-id="lore.id"
                entity-type="Lore"
                @changed="refreshLore"
              />
            </v-tabs-window-item>

            <!-- Common World Tab -->
            <v-tabs-window-item value="world">
              <div class="d-flex flex-column" style="gap: 24px; padding-top: 8px">
                <!-- NPCs Section -->
                <div>
                  <div class="common-world-section-title">
                    <v-icon size="18" class="mr-1">mdi-account</v-icon>
                    {{ $t('npcs.title') }}
                    <v-chip size="x-small" class="ml-2">{{ counts.npcs }}</v-chip>
                  </div>
                  <v-list v-if="linkedNpcs.length > 0" class="pa-0 mb-3">
                    <v-list-item v-for="npc in linkedNpcs" :key="npc.id" class="mb-2" border>
                      <template #prepend>
                        <v-avatar v-if="npc.image_url" size="40" rounded="lg"><v-img :src="`/uploads/${npc.image_url}`" /></v-avatar>
                        <v-icon v-else icon="mdi-account" color="primary" />
                      </template>
                      <v-list-item-title>{{ npc.name }}</v-list-item-title>
                      <v-list-item-subtitle v-if="npc.description">{{ npc.description.substring(0, 100) }}{{ npc.description.length > 100 ? '...' : '' }}</v-list-item-subtitle>
                      <template #append><v-btn icon="mdi-delete" variant="text" size="small" color="error" @click="removeNpc(npc)" /></template>
                    </v-list-item>
                  </v-list>
                  <div v-else class="d-flex justify-center align-center py-3 text-medium-emphasis">
                    <v-icon size="20" color="grey-darken-1" class="mr-2">mdi-account-off</v-icon>
                    <span class="text-body-2">{{ $t('lore.noLinkedNpcs') }}</span>
                  </div>
                  <v-expansion-panels class="mb-3">
                    <v-expansion-panel>
                      <v-expansion-panel-title><v-icon start>mdi-plus</v-icon>{{ $t('lore.addNpc') }}</v-expansion-panel-title>
                      <v-expansion-panel-text>
                        <v-autocomplete v-model="selectedNpcId" :items="availableNpcs" item-title="name" item-value="id" :label="$t('lore.selectNpc')" :placeholder="$t('lore.selectNpcPlaceholder')" variant="outlined" clearable class="mb-2">
                          <template #prepend-item><v-list-item class="text-primary" @click="openQuickCreate('NPC')"><template #prepend><v-icon>mdi-plus</v-icon></template><v-list-item-title>{{ $t('quickCreate.newNpc') }}</v-list-item-title></v-list-item><v-divider class="my-1" /></template>
                        </v-autocomplete>
                        <v-btn color="primary" block :disabled="!selectedNpcId" :loading="loadingNpcs" @click="addNpc">{{ $t('lore.linkNpc') }}</v-btn>
                      </v-expansion-panel-text>
                    </v-expansion-panel>
                  </v-expansion-panels>
                </div>

                <!-- Factions Section -->
                <div>
                  <div class="common-world-section-title">
                    <v-icon size="18" class="mr-1">mdi-shield-account</v-icon>
                    {{ $t('factions.title') }}
                    <v-chip size="x-small" class="ml-2">{{ counts.factions }}</v-chip>
                  </div>
                  <v-list v-if="linkedFactions.length > 0" class="pa-0 mb-3">
                    <v-list-item v-for="faction in linkedFactions" :key="faction.id" class="mb-2" border>
                      <template #prepend>
                        <v-avatar v-if="faction.image_url" size="40" rounded="lg"><v-img :src="`/uploads/${faction.image_url}`" /></v-avatar>
                        <v-icon v-else icon="mdi-shield-account" color="primary" />
                      </template>
                      <v-list-item-title>{{ faction.name }}</v-list-item-title>
                      <v-list-item-subtitle v-if="faction.description">{{ faction.description.substring(0, 100) }}{{ faction.description.length > 100 ? '...' : '' }}</v-list-item-subtitle>
                      <template #append><v-btn icon="mdi-delete" variant="text" size="small" color="error" @click="removeFaction(faction)" /></template>
                    </v-list-item>
                  </v-list>
                  <div v-else class="d-flex justify-center align-center py-3 text-medium-emphasis">
                    <v-icon size="20" color="grey-darken-1" class="mr-2">mdi-shield-off</v-icon>
                    <span class="text-body-2">{{ $t('lore.noLinkedFactions') }}</span>
                  </div>
                  <v-expansion-panels class="mb-3">
                    <v-expansion-panel>
                      <v-expansion-panel-title><v-icon start>mdi-plus</v-icon>{{ $t('lore.addFaction') }}</v-expansion-panel-title>
                      <v-expansion-panel-text>
                        <v-autocomplete v-model="selectedFactionId" :items="availableFactions" item-title="name" item-value="id" :label="$t('lore.selectFaction')" :placeholder="$t('lore.selectFactionPlaceholder')" variant="outlined" clearable class="mb-2">
                          <template #prepend-item><v-list-item class="text-primary" @click="openQuickCreate('Faction')"><template #prepend><v-icon>mdi-plus</v-icon></template><v-list-item-title>{{ $t('quickCreate.newFaction') }}</v-list-item-title></v-list-item><v-divider class="my-1" /></template>
                        </v-autocomplete>
                        <v-btn color="primary" block :disabled="!selectedFactionId" :loading="loadingFactions" @click="addFaction">{{ $t('lore.linkFaction') }}</v-btn>
                      </v-expansion-panel-text>
                    </v-expansion-panel>
                  </v-expansion-panels>
                </div>

                <!-- Items Section -->
                <div>
                  <div class="common-world-section-title">
                    <v-icon size="18" class="mr-1">mdi-treasure-chest</v-icon>
                    {{ $t('items.title') }}
                    <v-chip size="x-small" class="ml-2">{{ counts.items }}</v-chip>
                  </div>
                  <v-list v-if="linkedItems.length > 0" class="pa-0 mb-3">
                    <v-list-item v-for="item in linkedItems" :key="item.id" class="mb-2" border>
                      <template #prepend>
                        <v-avatar v-if="item.image_url" size="48" class="mr-3"><v-img :src="`/uploads/${item.image_url}`" /></v-avatar>
                        <v-avatar v-else size="48" class="mr-3" color="surface-variant"><v-icon icon="mdi-treasure-chest" /></v-avatar>
                      </template>
                      <v-list-item-title>{{ item.name }}</v-list-item-title>
                      <v-list-item-subtitle v-if="item.description">{{ item.description.substring(0, 80) }}{{ item.description.length > 80 ? '...' : '' }}</v-list-item-subtitle>
                      <template #append><v-btn icon="mdi-delete" variant="text" color="error" size="small" @click="removeItem(item)" /></template>
                    </v-list-item>
                  </v-list>
                  <div v-else class="d-flex justify-center align-center py-3 text-medium-emphasis">
                    <v-icon size="20" color="grey-darken-1" class="mr-2">mdi-treasure-chest-outline</v-icon>
                    <span class="text-body-2">{{ $t('lore.noLinkedItems') }}</span>
                  </div>
                  <v-expansion-panels class="mb-3">
                    <v-expansion-panel>
                      <v-expansion-panel-title><v-icon start>mdi-plus</v-icon>{{ $t('lore.linkItem') }}</v-expansion-panel-title>
                      <v-expansion-panel-text>
                        <v-autocomplete v-model="selectedItemId" :items="itemsForSelect" :label="$t('lore.selectItem')" variant="outlined" clearable class="mb-2">
                          <template #prepend-item><v-list-item class="text-primary" @click="openQuickCreate('Item')"><template #prepend><v-icon>mdi-plus</v-icon></template><v-list-item-title>{{ $t('quickCreate.newItem') }}</v-list-item-title></v-list-item><v-divider class="my-1" /></template>
                        </v-autocomplete>
                        <v-btn color="primary" block :disabled="!selectedItemId" :loading="loadingItems" @click="addItem">{{ $t('lore.linkItem') }}</v-btn>
                      </v-expansion-panel-text>
                    </v-expansion-panel>
                  </v-expansion-panels>
                </div>

                <!-- Locations Section -->
                <div>
                  <div class="common-world-section-title">
                    <v-icon size="18" class="mr-1">mdi-map-marker</v-icon>
                    {{ $t('locations.title') }}
                    <v-chip size="x-small" class="ml-2">{{ counts.locations }}</v-chip>
                  </div>
                  <v-list v-if="linkedLocations.length > 0" class="pa-0 mb-3">
                    <v-list-item v-for="location in linkedLocations" :key="location.id" class="mb-2" border>
                      <template #prepend>
                        <v-avatar v-if="location.image_url" size="48" class="mr-3"><v-img :src="`/uploads/${location.image_url}`" /></v-avatar>
                        <v-avatar v-else size="48" class="mr-3" color="surface-variant"><v-icon icon="mdi-map-marker" /></v-avatar>
                      </template>
                      <v-list-item-title>{{ location.name }}</v-list-item-title>
                      <v-list-item-subtitle v-if="location.description">{{ location.description.substring(0, 80) }}{{ location.description.length > 80 ? '...' : '' }}</v-list-item-subtitle>
                      <template #append>
                        <v-btn v-if="location.direction === 'outgoing' || !location.direction" icon="mdi-delete" variant="text" color="error" size="small" @click="removeLocation(location)" />
                      </template>
                    </v-list-item>
                  </v-list>
                  <div v-else class="d-flex justify-center align-center py-3 text-medium-emphasis">
                    <v-icon size="20" color="grey-darken-1" class="mr-2">mdi-map-marker-off</v-icon>
                    <span class="text-body-2">{{ $t('lore.noLinkedLocations') }}</span>
                  </div>
                  <v-expansion-panels class="mb-3">
                    <v-expansion-panel>
                      <v-expansion-panel-title><v-icon start>mdi-plus</v-icon>{{ $t('lore.linkLocation') }}</v-expansion-panel-title>
                      <v-expansion-panel-text>
                        <v-autocomplete v-model="selectedLocationId" :items="locationsForSelect" :label="$t('lore.selectLocation')" :placeholder="$t('lore.selectLocationPlaceholder')" variant="outlined" clearable class="mb-2">
                          <template #prepend-item><v-list-item class="text-primary" @click="openQuickCreate('Location')"><template #prepend><v-icon>mdi-plus</v-icon></template><v-list-item-title>{{ $t('quickCreate.newLocation') }}</v-list-item-title></v-list-item><v-divider class="my-1" /></template>
                        </v-autocomplete>
                        <v-btn color="primary" block :disabled="!selectedLocationId" :loading="loadingLocations" @click="addLocation">{{ $t('lore.linkLocation') }}</v-btn>
                      </v-expansion-panel-text>
                    </v-expansion-panel>
                  </v-expansion-panels>
                </div>

                <!-- Players Section -->
                <div>
                  <div class="common-world-section-title">
                    <v-icon size="18" class="mr-1">mdi-account-star</v-icon>
                    {{ $t('players.title') }}
                    <v-chip size="x-small" class="ml-2">{{ counts.players }}</v-chip>
                  </div>
                  <EntityPlayersTab
                    v-if="lore"
                    :entity-id="lore.id"
                    :relation-types="LORE_PLAYER_RELATION_TYPES"
                    i18n-prefix="players.loreRelationTypes"
                    @changed="refreshLore"
                  />
                </div>
              </div>
            </v-tabs-window-item>
          </v-tabs-window>

          <!-- Create Form (no tabs) -->
          <div v-if="!lore">
            <!-- Image picker for create mode -->
            <div class="create-image-picker mb-4" @click="triggerCreateImageUpload" @dragover.prevent @drop.prevent="handleCreateImageDrop">
              <input ref="createFileInputRef" type="file" accept="image/*" style="display:none" @change="handleCreateImageSelect" />
              <div v-if="createImagePreview" class="create-image-preview">
                <img :src="createImagePreview" class="create-image-thumb" alt="" />
                <v-btn icon="mdi-close" size="x-small" variant="flat" color="error" class="create-image-remove" @click.stop="removeCreateImage" />
              </div>
              <div v-else class="create-image-placeholder">
                <v-icon size="32" color="grey">mdi-camera-plus-outline</v-icon>
                <span class="text-caption text-medium-emphasis mt-1">{{ $t('common.addImage') }}</span>
              </div>
            </div>
            <v-text-field
              v-model="form.name"
              :label="$t('lore.name')"
              :rules="[(v: string) => !!v || $t('lore.nameRequired')]"
              variant="outlined"
              class="mb-4"
            />

            <v-select
              v-model="form.type"
              :label="$t('lore.type')"
              :placeholder="$t('lore.typePlaceholder')"
              :items="loreTypeItems"
              variant="outlined"
              clearable
              class="mb-4"
            />

            <v-text-field
              v-model="form.date"
              :label="$t('lore.date')"
              :placeholder="$t('lore.datePlaceholder')"
              variant="outlined"
              type="date"
              class="mb-4"
            />

            <v-textarea
              v-model="form.description"
              :label="$t('lore.description')"
              variant="outlined"
              rows="5"
              auto-grow
            />
          </div>
        </v-card-text>

        <v-card-actions class="flex-shrink-0">
          <v-spacer />
          <v-btn variant="text" :disabled="saving" @click="close">
            {{ $t('common.cancel') }}
          </v-btn>
          <!-- Save button with wrapper for tooltip on disabled state -->
          <div class="d-inline-block">
            <v-btn
              color="primary"
              :disabled="!form.name || hasDirtyTabs"
              :loading="saving"
              @click="save"
            >
              {{ lore ? $t('common.save') : $t('common.create') }}
            </v-btn>
            <v-tooltip v-if="hasDirtyTabs" activator="parent" location="top">
              {{ $t('common.unsavedTabChanges', { tabs: dirtyTabLabels.join(', ') }) }}
            </v-tooltip>
          </div>
        </v-card-actions>
      </template>
    </v-card>
  </v-dialog>

  <!-- Image Preview Dialog -->
  <ImagePreviewDialog v-model="showImagePreview" :image-url="previewImageUrl" :title="previewImageTitle" />

  <!-- Quick Create Dialog (single instance, dynamic type) -->
  <SharedQuickCreateEntityDialog
    v-model="showQuickCreate"
    :entity-type="quickCreateType"
    @created="handleQuickCreated"
  />
</template>

<script setup lang="ts">
import type { Lore } from '~~/types/lore'
import { LORE_TYPES, LORE_PLAYER_RELATION_TYPES } from '~~/types/lore'
import EntityDocuments from '~/components/shared/EntityDocuments.vue'
import EntityPlayersTab from '~/components/shared/EntityPlayersTab.vue'
import ImagePreviewDialog from '~/components/shared/ImagePreviewDialog.vue'
import LocationSelectWithMap from '~/components/shared/LocationSelectWithMap.vue'
import { useEntitiesStore } from '~/stores/entities'
import { useCampaignStore } from '~/stores/campaign'
import { useSnackbarStore } from '~/stores/snackbar'

// ============================================================================
// Props & Emits
// ============================================================================
const props = defineProps<{
  show: boolean
  loreId?: number | null
  initialTab?: string // Tab to open when dialog opens (default: 'details')
}>()

const emit = defineEmits<{
  'update:show': [value: boolean]
  'saved': [lore: Lore]
  'created': [lore: Lore]
}>()

// ============================================================================
// Composables & Stores
// ============================================================================
const { t } = useI18n()
const entitiesStore = useEntitiesStore()
const campaignStore = useCampaignStore()
const snackbarStore = useSnackbarStore()

// Dirty state management for tabs
const { hasDirtyTabs, dirtyTabLabels, setDirty, registerTab } = useDialogDirtyStateProvider()

// ============================================================================
// Internal State
// ============================================================================
const internalShow = computed({
  get: () => props.show,
  set: value => emit('update:show', value),
})

const loading = ref(false)
const saving = ref(false)
const activeTab = ref('details')
const lore = ref<Lore | null>(null)

// Create-mode image
const createFileInputRef = ref<HTMLInputElement | null>(null)
const createImageFile = ref<File | null>(null)
const createImagePreview = computed(() => createImageFile.value ? URL.createObjectURL(createImageFile.value) : null)
function triggerCreateImageUpload() {
  createFileInputRef.value?.click()
}
function removeCreateImage() {
  createImageFile.value = null
}
function handleCreateImageSelect(e: Event) {
  const f = (e.target as HTMLInputElement).files?.[0]
  if (f) createImageFile.value = f
}
function handleCreateImageDrop(e: DragEvent) {
  const f = e.dataTransfer?.files?.[0]
  if (f && f.type.startsWith('image/')) createImageFile.value = f
}

// Form state
const form = ref({
  name: '',
  description: '',
  type: '' as string,
  date: '',
  location_id: null as number | null,
  tags: [] as string[],
})

// Map sync data (from LocationSelectWithMap)
const mapSyncData = ref<{ locationId: number | null, mapIds: number[] } | null>(null)

// Counts for tab badges
const counts = ref({
  npcs: 0,
  items: 0,
  factions: 0,
  locations: 0,
  players: 0,
  documents: 0,
  images: 0,
})

// Relations - API returns relation_id as 'id', entity data separately
interface LinkedEntity {
  id: number // This is the RELATION ID from the API
  from_entity_id: number
  to_entity_id: number
  name: string
  description: string | null
  image_url: string | null
  direction?: 'outgoing' | 'incoming'
}

const linkedNpcs = ref<LinkedEntity[]>([])
const linkedFactions = ref<LinkedEntity[]>([])
const linkedItems = ref<LinkedEntity[]>([])
const linkedLocations = ref<LinkedEntity[]>([])

const loadingNpcs = ref(false)
const loadingFactions = ref(false)
const loadingItems = ref(false)
const loadingLocations = ref(false)

// Selected IDs for adding
const selectedNpcId = ref<number | null>(null)
const selectedFactionId = ref<number | null>(null)
const selectedItemId = ref<number | null>(null)
const selectedLocationId = ref<number | null>(null)

// Quick Create state (single dialog, dynamic type)
const showQuickCreate = ref(false)
const quickCreateType = ref<'NPC' | 'Location' | 'Faction' | 'Item' | 'Lore' | 'Player'>('NPC')

// Track dirty state for inline tabs (form has unsaved selection)
// Register tabs first, then watch for dirty state changes
registerTab('npcs', t('npcs.title'))
registerTab('factions', t('factions.title'))
registerTab('items', t('items.title'))
registerTab('locations', t('locations.title'))

const npcsTabDirty = computed(() => !!selectedNpcId.value)
const factionsTabDirty = computed(() => !!selectedFactionId.value)
const itemsTabDirty = computed(() => !!selectedItemId.value)
const locationsTabDirty = computed(() => !!selectedLocationId.value)

watch(npcsTabDirty, dirty => setDirty('npcs', dirty), { immediate: true })
watch(factionsTabDirty, dirty => setDirty('factions', dirty), { immediate: true })
watch(itemsTabDirty, dirty => setDirty('items', dirty), { immediate: true })
watch(locationsTabDirty, dirty => setDirty('locations', dirty), { immediate: true })

// Image preview
const showImagePreview = ref(false)
const previewImageUrl = ref('')
const previewImageTitle = ref('')

// ============================================================================
// Computed: Available entities from store (sorted alphabetically)
// ============================================================================
const availableNpcs = computed(() =>
  entitiesStore.npcs
    .map(n => ({ id: n.id, name: n.name, image_url: n.image_url }))
    .sort((a, b) => a.name.localeCompare(b.name)),
)

const availableFactions = computed(() =>
  entitiesStore.factions
    .map(f => ({ id: f.id, name: f.name, image_url: f.image_url }))
    .sort((a, b) => a.name.localeCompare(b.name)),
)

const itemsForSelect = computed(() =>
  entitiesStore.items
    .map(i => ({ title: i.name, value: i.id }))
    .sort((a, b) => a.title.localeCompare(b.title)),
)

const locationsForSelect = computed(() =>
  entitiesStore.locations
    .map(l => ({ title: l.name, value: l.id }))
    .sort((a, b) => a.title.localeCompare(b.title)),
)

const loreTypeItems = computed(() =>
  LORE_TYPES.map(type => ({
    title: t(`lore.types.${type}`),
    value: type,
  })).sort((a, b) => a.title.localeCompare(b.title)),
)

// ============================================================================
// Watch: Load data when dialog opens or loreId changes
// ============================================================================
watch(
  () => [props.show, props.loreId],
  async ([show, loreId]) => {
    if (show) {
      await loadData(loreId as number | null | undefined)
    }
  },
  { immediate: true },
)

// ============================================================================
// Data Loading
// ============================================================================
async function loadData(loreId: number | null | undefined) {
  loading.value = true
  activeTab.value = props.initialTab || 'details'

  try {
    await loadStoreData()

    if (loreId) {
      await loadLore(loreId)
      await loadRelations(loreId)
    }
    else {
      resetForm()
    }
  }
  finally {
    loading.value = false
  }
}

async function loadStoreData() {
  const campaignId = campaignStore.activeCampaignId
  if (!campaignId) return

  await Promise.all([
    entitiesStore.fetchNPCs(campaignId),
    entitiesStore.fetchFactions(campaignId),
    entitiesStore.fetchItems(campaignId),
    entitiesStore.fetchLocations(campaignId),
    entitiesStore.fetchPlayers(campaignId),
  ])
}

async function loadLore(loreId: number) {
  try {
    const data = await $fetch<Lore>(`/api/lore/${loreId}`)
    lore.value = data

    form.value = {
      name: data.name,
      description: data.description || '',
      type: data.metadata?.type || '',
      date: data.metadata?.date || '',
      location_id: data.location_id || null,
      tags: Array.isArray(data.metadata?.tags) ? data.metadata.tags as string[] : [],
    }

    await loadCounts(loreId)
  }
  catch (e) {
    console.error('[LoreEditDialog] Failed to load lore:', e)
  }
}

async function loadCounts(loreId: number) {
  try {
    const data = await $fetch<{
      npcs: number
      items: number
      factions: number
      locations: number
      players: number
      documents: number
      images: number
    }>(`/api/lore/${loreId}/counts`)
    counts.value = data
    // Also update the store's lore counts for card badge updates (no extra fetch)
    entitiesStore.setLoreCounts(loreId, data)
  }
  catch (e) {
    console.error('[LoreEditDialog] Failed to load counts:', e)
  }
}

async function loadRelations(loreId: number) {
  loadingNpcs.value = true
  loadingFactions.value = true
  loadingItems.value = true
  loadingLocations.value = true

  try {
    const [npcs, factions, items, locations] = await Promise.all([
      $fetch<LinkedEntity[]>(`/api/entities/${loreId}/related/npcs`).catch(() => []),
      $fetch<LinkedEntity[]>(`/api/entities/${loreId}/related/factions`).catch(() => []),
      $fetch<LinkedEntity[]>(`/api/entities/${loreId}/related/items`).catch(() => []),
      $fetch<LinkedEntity[]>(`/api/entities/${loreId}/related/locations`).catch(() => []),
    ])

    linkedNpcs.value = npcs
    linkedFactions.value = factions
    linkedItems.value = items
    linkedLocations.value = locations
  }
  catch (e) {
    console.error('[LoreEditDialog] Failed to load relations:', e)
  }
  finally {
    loadingNpcs.value = false
    loadingFactions.value = false
    loadingItems.value = false
    loadingLocations.value = false
  }
}

async function refreshLore() {
  if (lore.value?.id) {
    await Promise.all([loadRelations(lore.value.id), loadCounts(lore.value.id)])
  }
}

function resetForm() {
  lore.value = null
  form.value = { name: '', description: '', type: '', date: '', location_id: null, tags: [] as string[] }
  mapSyncData.value = null
  linkedNpcs.value = []
  linkedFactions.value = []
  linkedItems.value = []
  linkedLocations.value = []
  selectedNpcId.value = null
  selectedFactionId.value = null
  selectedItemId.value = null
  selectedLocationId.value = null
  counts.value = { npcs: 0, items: 0, factions: 0, locations: 0, players: 0, documents: 0, images: 0 }
}

// ============================================================================
// Save & Close
// ============================================================================
async function save() {
  if (!form.value.name) return

  saving.value = true

  try {
    const campaignId = campaignStore.activeCampaignId
    if (!campaignId) throw new Error('No active campaign')

    const metadata: Record<string, unknown> = {}
    if (form.value.type) metadata.type = form.value.type
    if (form.value.date) metadata.date = form.value.date
    if (form.value.tags?.length) metadata.tags = form.value.tags

    if (lore.value) {
      // Update existing lore via store (no skeleton loader)
      const updated = await entitiesStore.updateLore(lore.value.id, {
        name: form.value.name,
        description: form.value.description || null,
        location_id: form.value.location_id,
        metadata: Object.keys(metadata).length > 0 ? metadata : null,
      })

      // Handle map sync if enabled
      if (mapSyncData.value && mapSyncData.value.locationId && mapSyncData.value.mapIds.length > 0) {
        await syncToMaps(lore.value.id, mapSyncData.value.mapIds)
      }

      emit('saved', updated)
    }
    else {
      // Create new lore via store
      const created = await entitiesStore.createLore(campaignId, {
        name: form.value.name,
        description: form.value.description || null,
        location_id: form.value.location_id,
        metadata: Object.keys(metadata).length > 0 ? metadata : null,
      })

      // Handle map sync if enabled
      if (mapSyncData.value && mapSyncData.value.locationId && mapSyncData.value.mapIds.length > 0) {
        await syncToMaps(created.id, mapSyncData.value.mapIds)
      }

      // Upload create-mode image if one was selected
      if (createImageFile.value) {
        const fd = new FormData()
        fd.append('image', createImageFile.value)
        const imgResp = await fetch(`/api/entities/${created.id}/upload-image`, { method: 'POST', body: fd }).catch(() => null)
        if (imgResp?.ok) {
          const imgResult = await imgResp.json().catch(() => null)
          if (imgResult?.imageUrl) {
            const loreItem = entitiesStore.lore.find(l => l.id === created.id)
            if (loreItem) loreItem.image_url = imgResult.imageUrl
          }
        }
        createImageFile.value = null
      }

      // Load counts for new Lore
      await entitiesStore.loadLoreCounts(created.id)
      emit('created', created)
    }

    close()
  }
  catch (e) {
    console.error('[LoreEditDialog] Failed to save:', e)
  }
  finally {
    saving.value = false
  }
}

function close() {
  internalShow.value = false
}

// Sync Lore marker to selected maps - place inside location circle if available
async function syncToMaps(entityId: number, mapIds: number[]) {
  const locationId = form.value.location_id
  let mapsWithArea: Array<{ map_id: number, map_name: string, area_id: number }> = []
  let locationName = ''

  if (locationId) {
    try {
      mapsWithArea = await $fetch<Array<{ map_id: number, map_name: string, area_id: number }>>(
        `/api/locations/${locationId}/maps-with-area`,
      )
      const location = await $fetch<{ name: string }>(`/api/locations/${locationId}`)
      locationName = location.name
    }
    catch (e) {
      console.error('[LoreEditDialog] Failed to get maps with area:', e)
    }
  }

  const mapsWithoutLocation: string[] = []

  let allMaps: Array<{ id: number, name: string }> = []
  try {
    allMaps = await $fetch<Array<{ id: number, name: string }>>('/api/maps', {
      query: { campaignId: campaignStore.activeCampaignId },
    })
  }
  catch (e) {
    console.error('[LoreEditDialog] Failed to get maps:', e)
  }

  for (const mapId of mapIds) {
    try {
      const areaInfo = mapsWithArea.find(m => m.map_id === mapId)

      if (areaInfo) {
        await $fetch(`/api/maps/${mapId}/place-in-area`, {
          method: 'POST',
          body: {
            entity_id: entityId,
            area_id: areaInfo.area_id,
          },
        })
      }
      else {
        const existingMarkers = await $fetch<Array<{ id: number }>>(`/api/maps/${mapId}/markers`, {
          query: { entityId },
        })

        if (existingMarkers.length === 0) {
          await $fetch(`/api/maps/${mapId}/markers`, {
            method: 'POST',
            body: {
              entity_id: entityId,
              x: 50,
              y: 50,
            },
          })
        }

        if (locationId) {
          const mapInfo = allMaps.find(m => m.id === mapId)
          if (mapInfo) {
            mapsWithoutLocation.push(mapInfo.name)
          }
        }
      }
    }
    catch (e) {
      console.error(`[LoreEditDialog] Failed to sync to map ${mapId}:`, e)
    }
  }

  if (mapsWithoutLocation.length > 0 && locationId) {
    if (mapsWithoutLocation.length === 1) {
      snackbarStore.warning(
        t('maps.locationNotOnMap', { location: locationName, map: mapsWithoutLocation[0] }),
      )
    }
    else {
      snackbarStore.warning(
        t('maps.locationNotOnMaps', { location: locationName, count: mapsWithoutLocation.length }),
      )
    }
  }
}

// ============================================================================
// NPCs
// ============================================================================
async function addNpc() {
  if (!lore.value || !selectedNpcId.value) return

  loadingNpcs.value = true
  try {
    await $fetch('/api/entity-relations', {
      method: 'POST',
      body: { fromEntityId: selectedNpcId.value, toEntityId: lore.value.id, relationType: 'kennt' },
    })
    await loadRelations(lore.value.id)
    await loadCounts(lore.value.id)
    selectedNpcId.value = null
  }
  catch (e) {
    console.error('[LoreEditDialog] Failed to add NPC:', e)
  }
  finally {
    loadingNpcs.value = false
  }
}

async function removeNpc(npc: LinkedEntity) {
  if (!lore.value) return

  try {
    // npc.id is the relation ID from the API
    await $fetch(`/api/entity-relations/${npc.id}`, { method: 'DELETE' })
    await loadRelations(lore.value.id)
    await loadCounts(lore.value.id)
  }
  catch (e) {
    console.error('[LoreEditDialog] Failed to remove NPC:', e)
  }
}

// ============================================================================
// Factions
// ============================================================================
async function addFaction() {
  if (!lore.value || !selectedFactionId.value) return

  loadingFactions.value = true
  try {
    await $fetch('/api/entity-relations', {
      method: 'POST',
      body: { fromEntityId: lore.value.id, toEntityId: selectedFactionId.value, relationType: 'bezieht sich auf' },
    })
    await loadRelations(lore.value.id)
    await loadCounts(lore.value.id)
    selectedFactionId.value = null
  }
  catch (e) {
    console.error('[LoreEditDialog] Failed to add faction:', e)
  }
  finally {
    loadingFactions.value = false
  }
}

async function removeFaction(faction: LinkedEntity) {
  if (!lore.value) return

  try {
    // faction.id is the relation ID from the API
    await $fetch(`/api/entity-relations/${faction.id}`, { method: 'DELETE' })
    await loadRelations(lore.value.id)
    await loadCounts(lore.value.id)
  }
  catch (e) {
    console.error('[LoreEditDialog] Failed to remove faction:', e)
  }
}

// ============================================================================
// Items
// ============================================================================
async function addItem() {
  if (!lore.value || !selectedItemId.value) return

  loadingItems.value = true
  try {
    await $fetch('/api/entity-relations', {
      method: 'POST',
      body: { fromEntityId: selectedItemId.value, toEntityId: lore.value.id, relationType: 'bezieht sich auf' },
    })
    await loadRelations(lore.value.id)
    await loadCounts(lore.value.id)
    selectedItemId.value = null
  }
  catch (e) {
    console.error('[LoreEditDialog] Failed to add item:', e)
  }
  finally {
    loadingItems.value = false
  }
}

async function removeItem(item: LinkedEntity) {
  if (!lore.value) return

  try {
    // item.id is the relation ID from the API
    await $fetch(`/api/entity-relations/${item.id}`, { method: 'DELETE' })
    await loadRelations(lore.value.id)
    await loadCounts(lore.value.id)
  }
  catch (e) {
    console.error('[LoreEditDialog] Failed to remove item:', e)
  }
}

// ============================================================================
// Locations
// ============================================================================
async function addLocation() {
  if (!lore.value || !selectedLocationId.value) return

  loadingLocations.value = true
  try {
    await $fetch('/api/entity-relations', {
      method: 'POST',
      body: { fromEntityId: lore.value.id, toEntityId: selectedLocationId.value, relationType: 'bezieht sich auf' },
    })
    await loadRelations(lore.value.id)
    await loadCounts(lore.value.id)
    selectedLocationId.value = null
  }
  catch (e) {
    console.error('[LoreEditDialog] Failed to add location:', e)
  }
  finally {
    loadingLocations.value = false
  }
}

async function removeLocation(location: LinkedEntity) {
  if (!lore.value) return

  try {
    // location.id is the relation ID from the API
    await $fetch(`/api/entity-relations/${location.id}`, { method: 'DELETE' })
    await loadRelations(lore.value.id)
    await loadCounts(lore.value.id)
  }
  catch (e) {
    console.error('[LoreEditDialog] Failed to remove location:', e)
  }
}

// ============================================================================
// Image Preview
// ============================================================================
function handleImagePreview(url: string, name?: string) {
  previewImageUrl.value = url
  previewImageTitle.value = name || lore.value?.name || ''
  showImagePreview.value = true
}

// ============================================================================
// Quick Create
// ============================================================================
function openQuickCreate(type: 'NPC' | 'Faction' | 'Item' | 'Location') {
  quickCreateType.value = type
  showQuickCreate.value = true
}

async function handleQuickCreated(newEntity: { id: number, name: string }) {
  const campaignId = campaignStore.activeCampaignId
  if (!campaignId) return

  switch (quickCreateType.value) {
    case 'NPC': {
      await entitiesStore.fetchNPCs(campaignId, true)
      const { setCounts } = useNpcCounts()
      setCounts(newEntity.id, {
        relations: 0,
        items: 0,
        locations: 0,
        documents: 0,
        images: 0,
        memberships: 0,
        lore: 0,
        notes: 0,
        players: 0,
        hasStats: false,
        factions: [],
        factionName: null,
      })
      selectedNpcId.value = newEntity.id
      break
    }
    case 'Faction': {
      await entitiesStore.fetchFactions(campaignId, true)
      const { setCounts } = useFactionCounts()
      setCounts(newEntity.id, {
        members: 0,
        items: 0,
        locations: 0,
        lore: 0,
        players: 0,
        documents: 0,
        images: 0,
        relations: 0,
      })
      selectedFactionId.value = newEntity.id
      break
    }
    case 'Item':
      await entitiesStore.fetchItems(campaignId, true)
      selectedItemId.value = newEntity.id
      break
    case 'Location':
      await entitiesStore.fetchLocations(campaignId, true)
      selectedLocationId.value = newEntity.id
      break
  }

  snackbarStore.success(t('quickCreate.created', { name: newEntity.name }))
}
</script>

<style scoped>
.create-image-picker {
  border: 2px dashed rgba(var(--v-border-color), 0.4);
  border-radius: 8px;
  cursor: pointer;
  transition: border-color 0.2s;
}
.create-image-picker:hover { border-color: rgba(var(--v-theme-primary), 0.6); }
.create-image-preview { position: relative; border-radius: 6px; overflow: hidden; }
.create-image-thumb { width: 100%; height: 140px; object-fit: cover; display: block; }
.create-image-remove { position: absolute; top: 4px; right: 4px; }
.create-image-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100px;
  gap: 4px;
}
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
