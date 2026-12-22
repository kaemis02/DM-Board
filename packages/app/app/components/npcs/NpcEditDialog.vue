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
          {{ npc ? $t('npcs.edit') : $t('npcs.create') }}
          <v-spacer />
          <SharedPinButton v-if="npc?.id" :entity-id="npc.id" variant="icon" />
        </v-card-title>

        <v-tabs v-if="npc" v-model="activeTab" class="mb-4 flex-shrink-0" show-arrows>
          <v-tab value="details">
            <v-icon start>mdi-account-details</v-icon>
            {{ $t('npcs.details') }}
          </v-tab>
          <v-tab value="statBlock">
            <v-icon start>mdi-clipboard-list-outline</v-icon>
            {{ $t('entityStats.title') }}
            <v-chip v-if="counts.hasStats" size="x-small" class="ml-2" color="primary">
              <v-icon size="x-small">mdi-check</v-icon>
            </v-chip>
          </v-tab>
          <v-tab value="documents">
            <v-icon start>mdi-file-document</v-icon>
            {{ $t('documents.title') }}
            <v-chip size="x-small" class="ml-2">{{ counts.documents }}</v-chip>
          </v-tab>
          <v-tab value="commonWorld">
            <v-icon start>mdi-web</v-icon>
            {{ $t('common.commonWorld') }}
            <v-chip size="x-small" class="ml-2">{{ commonWorldCount }}</v-chip>
          </v-tab>
        </v-tabs>

        <v-card-text class="flex-grow-1 overflow-y-auto">
          <v-tabs-window v-if="npc" v-model="activeTab">
            <!-- Details Tab -->
            <v-tabs-window-item value="details">
              <!-- Hidden file input -->
              <input
                ref="fileInputRef"
                type="file"
                accept="image/*"
                style="display: none"
                @change="handleImageUpload"
              />

              <!-- Image Upload Section -->
              <EntityImageUpload
                class="mb-4"
                :image-url="npc?.image_url"
                :entity-name="form.name"
                entity-type="NPC"
                :uploading="uploadingImage"
                :deleting="deletingImage"
                :avatar-size="160"
                default-icon="mdi-account"
                @preview-image="handleImagePreview"
                @upload="triggerImageUpload"
                @download="downloadImage"
                @delete="deleteImage"
              />

              <v-text-field
                v-model="form.name"
                :label="$t('npcs.name')"
                :rules="[(v: string) => !!v || $t('npcs.nameRequired')]"
                variant="outlined"
                class="mb-4"
              />

              <v-textarea
                v-model="form.description"
                :label="$t('npcs.description')"
                variant="outlined"
                rows="4"
                class="mb-4"
              />

              <!-- Race & Class -->
              <v-row>
                <v-col cols="12" md="6">
                  <v-select
                    :key="`race-${locale}`"
                    v-model="form.metadata.race"
                    :items="raceItems"
                    :label="$t('npcs.race')"
                    variant="outlined"
                    clearable
                    item-title="title"
                    item-value="value"
                  />
                </v-col>
                <v-col cols="12" md="6">
                  <v-select
                    :key="`class-${locale}`"
                    v-model="form.metadata.class"
                    :items="classItems"
                    :label="$t('npcs.class')"
                    variant="outlined"
                    clearable
                    multiple
                    chips
                    item-title="title"
                    item-value="value"
                  />
                </v-col>
              </v-row>

              <!-- Age & Gender -->
              <v-row>
                <v-col cols="12" md="6">
                  <v-text-field
                    v-model.number="form.metadata.age"
                    :label="$t('npcs.age')"
                    variant="outlined"
                    type="number"
                    min="0"
                    clearable
                  />
                </v-col>
                <v-col cols="12" md="6">
                  <v-select
                    v-model="form.metadata.gender"
                    :label="$t('npcs.gender')"
                    :items="genderItems"
                    variant="outlined"
                    clearable
                  />
                </v-col>
              </v-row>

              <!-- Type & Status -->
              <v-row>
                <v-col cols="12" md="6">
                  <v-select
                    v-model="form.metadata.type"
                    :items="npcTypes"
                    :label="$t('npcs.type')"
                    variant="outlined"
                    clearable
                    multiple
                    chips
                  >
                    <template #item="{ props: itemProps, internalItem }">
                      <v-list-item v-bind="itemProps">
                        <template #prepend>
                          <v-icon :icon="getNpcTypeIcon(internalItem.value)" />
                        </template>
                      </v-list-item>
                    </template>
                    <template #selection="{ internalItem }">
                      <v-chip>
                        <template #prepend>
                          <v-icon :icon="getNpcTypeIcon(internalItem.value)" size="small" class="mr-1" />
                        </template>
                        {{ internalItem.title }}
                      </v-chip>
                    </template>
                  </v-select>
                </v-col>
                <v-col cols="12" md="6">
                  <v-select
                    v-model="form.metadata.status"
                    :items="npcStatuses"
                    :label="$t('npcs.status')"
                    variant="outlined"
                    clearable
                  >
                    <template #item="{ props: itemProps, internalItem }">
                      <v-list-item v-bind="itemProps">
                        <template #prepend>
                          <v-icon :icon="getNpcStatusIcon(internalItem.value)" :color="getNpcStatusColor(internalItem.value)" />
                        </template>
                      </v-list-item>
                    </template>
                    <template #selection="{ internalItem }">
                      <v-chip :color="getNpcStatusColor(internalItem.value)">
                        <template #prepend>
                          <v-icon :icon="getNpcStatusIcon(internalItem.value)" size="small" class="mr-1" />
                        </template>
                        {{ internalItem.title }}
                      </v-chip>
                    </template>
                  </v-select>
                </v-col>
              </v-row>

              <!-- HP & Initiative -->
              <v-row class="mt-2">
                <v-col cols="6" md="3">
                  <v-text-field
                    v-model.number="form.metadata.hp_current"
                    :label="$t('npcs.hpCurrent')"
                    variant="outlined"
                    type="number"
                    min="0"
                    clearable
                    density="compact"
                  />
                </v-col>
                <v-col cols="6" md="3">
                  <v-text-field
                    v-model.number="form.metadata.hp_max"
                    :label="$t('npcs.hpMax')"
                    variant="outlined"
                    type="number"
                    min="0"
                    clearable
                    density="compact"
                  />
                </v-col>
                <v-col cols="6" md="3">
                  <v-text-field
                    v-model.number="form.metadata.initiative"
                    :label="$t('npcs.initiative')"
                    variant="outlined"
                    type="number"
                    clearable
                    density="compact"
                  />
                </v-col>
                <v-col cols="6" md="3">
                  <v-text-field
                    v-model="form.metadata.condition"
                    :label="$t('npcs.condition')"
                    variant="outlined"
                    clearable
                    density="compact"
                  />
                </v-col>
              </v-row>

              <!-- Current Location -->
              <v-row class="mt-2">
                <v-col cols="12">
                  <LocationSelectWithMap
                    v-model="form.location_id"
                    :entity-id="npc?.id"
                    entity-type="NPC"
                    @update:map-sync="mapSyncData = $event"
                  />
                </v-col>
              </v-row>

              <!-- Tags -->
              <v-row class="mt-2">
                <v-col cols="12">
                  <v-combobox
                    v-model="form.metadata.tags"
                    :label="$t('common.tags')"
                    variant="outlined"
                    multiple
                    chips
                    closable-chips
                    density="compact"
                  />
                </v-col>
              </v-row>
            </v-tabs-window-item>

            <!-- Stat Block Tab -->
            <v-tabs-window-item value="statBlock">
              <SharedEntityStatsTab
                v-if="npc"
                ref="statsTabRef"
                :entity-id="npc.id"
                @changed="loadCounts(npc!.id)"
              />
            </v-tabs-window-item>

            <!-- Common World Tab (all relations in one place) -->
            <v-tabs-window-item value="commonWorld">
              <div class="d-flex flex-column" style="gap: 24px">
                <!-- NPCs -->
                <div>
                  <div class="common-world-section-title">
                    <v-icon size="18" class="mr-1">mdi-account-multiple</v-icon>
                    {{ $t('npcs.npcRelations') }}
                    <v-chip size="x-small" class="ml-2">{{ counts.relations }}</v-chip>
                  </div>
                  <NpcRelationsTab
                    v-if="npc"
                    :npc-relations="npcRelations"
                    :available-npcs="availableNpcs"
                    :adding="addingRelation"
                    @add="addNpcRelation"
                    @update="updateNpcRelation"
                    @remove="removeNpcRelation"
                  />
                </div>
                <!-- Locations -->
                <div>
                  <div class="common-world-section-title">
                    <v-icon size="18" class="mr-1">mdi-map-marker</v-icon>
                    {{ $t('npcs.linkedLocations') }}
                    <v-chip size="x-small" class="ml-2">{{ counts.locations }}</v-chip>
                  </div>
                  <EntityLocationsTab v-if="npc" :entity-id="npc.id" @changed="refreshNpc" />
                </div>
                <!-- Factions -->
                <div>
                  <div class="common-world-section-title">
                    <v-icon size="18" class="mr-1">mdi-shield-account</v-icon>
                    {{ $t('npcs.memberships') }}
                    <v-chip size="x-small" class="ml-2">{{ counts.memberships }}</v-chip>
                  </div>
                  <NpcMembershipsTab
                    :memberships="factionMemberships"
                    :factions="availableFactions"
                    :adding="addingMembership"
                    @add="addMembership"
                    @update="updateMembership"
                    @remove="removeMembership"
                  />
                </div>
                <!-- Items -->
                <div>
                  <div class="common-world-section-title">
                    <v-icon size="18" class="mr-1">mdi-sword</v-icon>
                    {{ $t('npcs.items') }}
                    <v-chip size="x-small" class="ml-2">{{ counts.items }}</v-chip>
                  </div>
                  <EntityItemsTab
                    :linked-items="npcItems"
                    :available-items="availableItems"
                    :loading="addingItem"
                    :show-avatar="false"
                    :show-relation-type="true"
                    :show-quantity="true"
                    :show-equipped="true"
                    :show-rarity="true"
                    :relation-type-suggestions="npcItemRelationTypeSuggestions"
                    @add="addItem"
                    @update="updateItem"
                    @remove="removeItem"
                  />
                </div>
                <!-- Lore -->
                <div>
                  <div class="common-world-section-title">
                    <v-icon size="18" class="mr-1">mdi-book-open-variant</v-icon>
                    {{ $t('npcs.badgeTooltips.lore') }}
                    <v-chip size="x-small" class="ml-2">{{ counts.lore }}</v-chip>
                  </div>
                  <EntityLoreTab
                    v-if="npc"
                    :linked-lore="linkedLore"
                    :available-lore="availableLore"
                    :loading="loadingLore"
                    @add="addLore"
                    @remove="removeLore"
                  />
                </div>
                <!-- Players -->
                <div>
                  <div class="common-world-section-title">
                    <v-icon size="18" class="mr-1">mdi-account-star</v-icon>
                    {{ $t('players.title') }}
                    <v-chip size="x-small" class="ml-2">{{ counts.players }}</v-chip>
                  </div>
                  <EntityPlayersTab v-if="npc" :entity-id="npc.id" @changed="refreshNpc" />
                </div>
              </div>
            </v-tabs-window-item>

            <!-- Documents Tab -->
            <v-tabs-window-item value="documents">
              <div v-if="npc">
                <EntityDocuments :entity-id="npc.id" entity-type="npc" @changed="refreshNpc" />
              </div>
            </v-tabs-window-item>
          </v-tabs-window>

          <!-- Create Form (no tabs) -->
          <div v-if="!npc">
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
              :label="$t('npcs.name')"
              :rules="[(v: string) => !!v || $t('npcs.nameRequired')]"
              variant="outlined"
              class="mb-4"
            />

            <v-textarea
              v-model="form.description"
              :label="$t('npcs.description')"
              variant="outlined"
              rows="4"
              class="mb-4"
            />

            <!-- Race & Class -->
            <v-row>
              <v-col cols="12" md="6">
                <v-select
                  :key="`race-${locale}`"
                  v-model="form.metadata.race"
                  :items="raceItems"
                  :label="$t('npcs.race')"
                  variant="outlined"
                  clearable
                  item-title="title"
                  item-value="value"
                />
              </v-col>
              <v-col cols="12" md="6">
                <v-select
                  :key="`class-${locale}`"
                  v-model="form.metadata.class"
                  :items="classItems"
                  :label="$t('npcs.class')"
                  variant="outlined"
                  clearable
                  multiple
                  chips
                  item-title="title"
                  item-value="value"
                />
              </v-col>
            </v-row>

            <!-- Age & Gender -->
            <v-row>
              <v-col cols="12" md="6">
                <v-text-field
                  v-model.number="form.metadata.age"
                  :label="$t('npcs.age')"
                  variant="outlined"
                  type="number"
                  min="0"
                  clearable
                />
              </v-col>
              <v-col cols="12" md="6">
                <v-select
                  v-model="form.metadata.gender"
                  :label="$t('npcs.gender')"
                  :items="genderItems"
                  variant="outlined"
                  clearable
                />
              </v-col>
            </v-row>

            <!-- Type & Status -->
            <v-row>
              <v-col cols="12" md="6">
                <v-select
                  v-model="form.metadata.type"
                  :items="npcTypes"
                  :label="$t('npcs.type')"
                  variant="outlined"
                  clearable
                  multiple
                  chips
                >
                  <template #item="{ props: itemProps, internalItem }">
                    <v-list-item v-bind="itemProps">
                      <template #prepend>
                        <v-icon :icon="getNpcTypeIcon(internalItem.value)" />
                      </template>
                    </v-list-item>
                  </template>
                  <template #selection="{ internalItem }">
                    <v-chip>
                      <template #prepend>
                        <v-icon :icon="getNpcTypeIcon(internalItem.value)" size="small" class="mr-1" />
                      </template>
                      {{ internalItem.title }}
                    </v-chip>
                  </template>
                </v-select>
              </v-col>
              <v-col cols="12" md="6">
                <v-select
                  v-model="form.metadata.status"
                  :items="npcStatuses"
                  :label="$t('npcs.status')"
                  variant="outlined"
                  clearable
                >
                  <template #item="{ props: itemProps, internalItem }">
                    <v-list-item v-bind="itemProps">
                      <template #prepend>
                        <v-icon :icon="getNpcStatusIcon(internalItem.value)" :color="getNpcStatusColor(internalItem.value)" />
                      </template>
                    </v-list-item>
                  </template>
                  <template #selection="{ internalItem }">
                    <v-chip :color="getNpcStatusColor(internalItem.value)">
                      <template #prepend>
                        <v-icon :icon="getNpcStatusIcon(internalItem.value)" size="small" class="mr-1" />
                      </template>
                      {{ internalItem.title }}
                    </v-chip>
                  </template>
                </v-select>
              </v-col>
            </v-row>

            <!-- HP & Initiative (Create mode) -->
            <v-row class="mt-2">
              <v-col cols="6" md="3">
                <v-text-field
                  v-model.number="form.metadata.hp_current"
                  :label="$t('npcs.hpCurrent')"
                  variant="outlined"
                  type="number"
                  min="0"
                  clearable
                  density="compact"
                />
              </v-col>
              <v-col cols="6" md="3">
                <v-text-field
                  v-model.number="form.metadata.hp_max"
                  :label="$t('npcs.hpMax')"
                  variant="outlined"
                  type="number"
                  min="0"
                  clearable
                  density="compact"
                />
              </v-col>
              <v-col cols="6" md="3">
                <v-text-field
                  v-model.number="form.metadata.initiative"
                  :label="$t('npcs.initiative')"
                  variant="outlined"
                  type="number"
                  clearable
                  density="compact"
                />
              </v-col>
              <v-col cols="6" md="3">
                <v-text-field
                  v-model="form.metadata.condition"
                  :label="$t('npcs.condition')"
                  variant="outlined"
                  clearable
                  density="compact"
                />
              </v-col>
            </v-row>

            <!-- Current Location (Create mode) -->
            <v-row class="mt-2">
              <v-col cols="12">
                <LocationSelectWithMap
                  v-model="form.location_id"
                  entity-type="NPC"
                  @update:map-sync="mapSyncData = $event"
                />
              </v-col>
            </v-row>
          </div>
        </v-card-text>

        <v-card-actions class="flex-shrink-0">
          <v-spacer />
          <v-btn
            variant="text"
            :disabled="saving || uploadingImage || deletingImage"
            @click="close"
          >
            {{ $t('common.cancel') }}
          </v-btn>
          <!-- Save button with wrapper for tooltip on disabled state -->
          <div class="d-inline-block">
            <v-btn
              color="primary"
              :disabled="!form.name || uploadingImage || deletingImage || hasDirtyTabs"
              :loading="saving"
              @click="save"
            >
              {{ npc ? $t('common.save') : $t('common.create') }}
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
  <ImagePreviewDialog
    v-model="showImagePreview"
    :image-url="previewImageUrl"
    :title="previewImageTitle"
  />
</template>

<script setup lang="ts">
import type { Lore } from '~~/types/lore'
import type { NpcItem, NpcMembership } from '~~/types/npc-components'
import { NPC_TYPES, NPC_STATUSES, NPC_ITEM_RELATION_TYPES, type NpcType, type NpcStatus, type NPC } from '~~/types/npc'
import NpcRelationsTab from './NpcRelationsTab.vue'
import EntityLocationsTab from '../shared/EntityLocationsTab.vue'
import NpcMembershipsTab from './NpcMembershipsTab.vue'
import EntityItemsTab from '../shared/EntityItemsTab.vue'
import EntityLoreTab from '../shared/EntityLoreTab.vue'
import EntityPlayersTab from '../shared/EntityPlayersTab.vue'
import NpcNotesTab from './NpcNotesTab.vue'
import EntityDocuments from '../shared/EntityDocuments.vue'
import SharedEntityStatsTab from '../shared/EntityStatsTab.vue'
import EntityImageUpload from '../shared/EntityImageUpload.vue'
import ImagePreviewDialog from '../shared/ImagePreviewDialog.vue'
import LocationSelectWithMap from '../shared/LocationSelectWithMap.vue'
import { useEntitiesStore } from '~/stores/entities'
import { useCampaignStore } from '~/stores/campaign'
import { useSnackbarStore } from '~/stores/snackbar'
import { getNpcTypeIcon, getNpcStatusIcon, getNpcStatusColor } from '~/utils/npc-icons'
import { toArray } from '~/utils/array'

// ============================================================================
// Props & Emits - SIMPLIFIED: only show and npcId needed!
// ============================================================================
const props = defineProps<{
  show: boolean
  npcId?: number | null // null/undefined = create mode
  initialTab?: string // Tab to open when dialog opens (default: 'details')
}>()

const emit = defineEmits<{
  'update:show': [value: boolean]
  'saved': [npc: NPC]
  'created': [npc: NPC]
}>()

// ============================================================================
// Composables & Stores
// ============================================================================
const { locale, t } = useI18n()
const entitiesStore = useEntitiesStore()
const campaignStore = useCampaignStore()
const snackbarStore = useSnackbarStore()
const { showUploadError, showImageError } = useErrorHandler()
const { downloadImage: downloadImageFile } = useImageDownload()

// Dirty state management for tabs
const { hasDirtyTabs, dirtyTabLabels } = useDialogDirtyStateProvider()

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
const npc = ref<NPC | null>(null)

// Form state - managed internally
const form = ref({
  name: '',
  description: '',
  location_id: null as number | null,
  metadata: {
    race: undefined as string | undefined,
    class: [] as string[],
    age: undefined as number | undefined,
    gender: undefined as string | undefined,
    type: [] as NpcType[],
    status: undefined as NpcStatus | undefined,
    notes: '' as string,
    hp_current: undefined as number | undefined,
    hp_max: undefined as number | undefined,
    condition: undefined as string | undefined,
    initiative: undefined as number | undefined,
  },
})

// Map sync data (from LocationSelectWithMap)
const mapSyncData = ref<{ locationId: number | null, mapIds: number[] } | null>(null)

// Relations data - loaded internally
interface NpcRelation {
  id: number
  related_npc_id: number
  related_npc_name: string
  related_npc_type: string
  relation_type: string
  notes: string | Record<string, unknown> | null
  image_url: string | null
  direction: 'outgoing' | 'incoming'
}

const npcRelations = ref<NpcRelation[]>([])
const factionMemberships = ref<NpcMembership[]>([])
const npcItems = ref<NpcItem[]>([])
const linkedLore = ref<Array<Pick<Lore, 'id' | 'name' | 'description' | 'image_url'>>>([])

// Stats tab ref (for saving stats on dialog save)
const statsTabRef = ref<{ saveStats: () => Promise<void> } | null>(null)

// Counts for tab badges
const counts = ref({
  relations: 0,
  locations: 0,
  memberships: 0,
  items: 0,
  notes: 0,
  documents: 0,
  lore: 0,
  players: 0,
  hasStats: false,
})

const commonWorldCount = computed(() =>
  counts.value.relations + counts.value.locations + counts.value.memberships
  + counts.value.items + counts.value.lore + counts.value.players,
)

// Loading states for relation operations
const addingRelation = ref(false)
const addingMembership = ref(false)
const addingItem = ref(false)
const loadingLore = ref(false)

// Reference data - loaded from API/store
const races = ref<Array<{ name: string, name_de?: string | null, name_en?: string | null }>>([])
const classes = ref<Array<{ name: string, name_de?: string | null, name_en?: string | null }>>([])

// Image management
const fileInputRef = ref<HTMLInputElement | null>(null)
const uploadingImage = ref(false)
const deletingImage = ref(false)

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

// Image preview
const showImagePreview = ref(false)
const previewImageUrl = ref('')
const previewImageTitle = ref('')

// ============================================================================
// Computed: Reference data for selects
// ============================================================================
const raceItems = computed(() =>
  races.value
    .map(race => ({
      title: race.name_en || race.name,
      value: race.name,
    }))
    .sort((a, b) => a.title.localeCompare(b.title)),
)

const classItems = computed(() =>
  classes.value
    .map(cls => ({
      title: cls.name_en || cls.name,
      value: cls.name,
    }))
    .sort((a, b) => a.title.localeCompare(b.title)),
)

const genderItems = computed(() => [
  { title: t('npcs.genders.male'), value: 'male' },
  { title: t('npcs.genders.female'), value: 'female' },
  { title: t('npcs.genders.nonbinary'), value: 'nonbinary' },
  { title: t('npcs.genders.other'), value: 'other' },
  { title: t('npcs.genders.unknown'), value: 'unknown' },
])

const npcTypes = computed(() =>
  NPC_TYPES.map(type => ({
    value: type,
    title: t(`npcs.types.${type}`),
  })).sort((a, b) => a.title.localeCompare(b.title)),
)

const npcStatuses = computed(() =>
  NPC_STATUSES.map(status => ({
    value: status,
    title: t(`npcs.statuses.${status}`),
  })).sort((a, b) => a.title.localeCompare(b.title)),
)

// Available entities from store (sorted alphabetically)
const availableNpcs = computed(() =>
  entitiesStore.npcs
    .filter(n => n.id !== npc.value?.id)
    .map(n => ({ id: n.id, name: n.name, image_url: n.image_url }))
    .sort((a, b) => a.name.localeCompare(b.name)),
)

const availableFactions = computed(() =>
  entitiesStore.factions
    .map(f => ({ id: f.id, name: f.name }))
    .sort((a, b) => a.name.localeCompare(b.name)),
)

const availableItems = computed(() =>
  entitiesStore.items
    .map(i => ({ id: i.id, name: i.name }))
    .sort((a, b) => a.name.localeCompare(b.name)),
)

const availableLore = computed(() =>
  entitiesStore.lore
    .map(l => ({ id: l.id, name: l.name }))
    .sort((a, b) => a.name.localeCompare(b.name)),
)

// Item relation type suggestions from TypeScript types
const npcItemRelationTypeSuggestions = computed(() =>
  NPC_ITEM_RELATION_TYPES.map(type => ({
    value: type,
    title: t(`npcs.itemRelationTypes.${type}`),
  })).sort((a, b) => a.title.localeCompare(b.title)),
)

// ============================================================================
// Watch: Load data when dialog opens or npcId changes
// ============================================================================
watch(
  () => [props.show, props.npcId],
  async ([show, npcId]) => {
    if (show) {
      await loadData(npcId as number | null | undefined)
    }
  },
  { immediate: true },
)

// ============================================================================
// Data Loading
// ============================================================================
async function loadData(npcId: number | null | undefined) {
  loading.value = true
  activeTab.value = props.initialTab || 'details'

  try {
    // Load reference data
    await Promise.all([
      loadReferenceData(),
      loadStoreData(),
    ])

    if (npcId) {
      // Edit mode: load NPC and relations
      await loadNpc(npcId)
      await loadRelations(npcId)
    }
    else {
      // Create mode: reset form
      resetForm()
    }
  }
  finally {
    loading.value = false
  }
}

async function loadReferenceData() {
  try {
    const [racesData, classesData] = await Promise.all([
      $fetch<Array<{ name: string, name_de?: string | null, name_en?: string | null }>>('/api/races'),
      $fetch<Array<{ name: string, name_de?: string | null, name_en?: string | null }>>('/api/classes'),
    ])
    races.value = racesData
    classes.value = classesData
  }
  catch (e) {
    console.error('[NpcEditDialog] Failed to load reference data:', e)
  }
}

async function loadStoreData() {
  const campaignId = campaignStore.activeCampaignId
  if (!campaignId) return

  // Ensure store has data for selects - just call fetch, store handles caching internally
  await Promise.all([
    entitiesStore.fetchNPCs(campaignId),
    entitiesStore.fetchFactions(campaignId),
    entitiesStore.fetchLocations(campaignId),
    entitiesStore.fetchItems(campaignId),
    entitiesStore.fetchLore(campaignId),
    entitiesStore.fetchPlayers(campaignId),
  ])
}

async function loadNpc(npcId: number) {
  try {
    const data = await $fetch<NPC>(`/api/npcs/${npcId}`)
    npc.value = data

    // Populate form from NPC
    form.value = {
      name: data.name,
      description: data.description || '',
      location_id: data.location_id || null,
      metadata: {
        race: data.metadata?.race as string | undefined,
        class: toArray(data.metadata?.class),
        age: data.metadata?.age as number | undefined,
        gender: data.metadata?.gender as string | undefined,
        type: toArray(data.metadata?.type) as NpcType[],
        status: data.metadata?.status as NpcStatus | undefined,
        notes: (data.metadata?.notes as string) || '',
        hp_current: data.metadata?.hp_current as number | undefined,
        hp_max: data.metadata?.hp_max as number | undefined,
        condition: data.metadata?.condition as string | undefined,
        initiative: data.metadata?.initiative as number | undefined,
        tags: toArray(data.metadata?.tags) as string[],
      },
    }

    // Load counts for tab badges
    await loadCounts(npcId)
  }
  catch (e) {
    console.error('[NpcEditDialog] Failed to load NPC:', e)
  }
}

async function loadCounts(npcId: number) {
  try {
    const data = await $fetch<{
      relations: number
      locations: number
      memberships: number
      items: number
      notes: number
      documents: number
      lore: number
      players: number
      hasStats: boolean
    }>(`/api/npcs/${npcId}/counts`)
    counts.value = data
  }
  catch (e) {
    console.error('[NpcEditDialog] Failed to load counts:', e)
  }
}

async function loadRelations(npcId: number) {
  try {
    // Load NPC relations (other NPCs + locations)
    const relationsData = await $fetch<NpcRelation[]>(`/api/npcs/${npcId}/relations`)
    // Sort alphabetically by related NPC name
    npcRelations.value = relationsData.sort((a, b) =>
      a.related_npc_name.localeCompare(b.related_npc_name),
    )

    // Load all entity relations (includes faction memberships)
    interface AllRelation {
      id: number
      from_entity_id: number
      to_entity_id: number
      to_entity_name: string
      to_entity_type: string
      relation_type: string
      notes: Record<string, unknown> | null
      created_at: string
    }
    const allRelations = await $fetch<AllRelation[]>(`/api/npcs/${npcId}/all-relations`)
    // Filter faction memberships and map to NpcMembership format
    factionMemberships.value = allRelations
      .filter(rel => rel.to_entity_type === 'Faction')
      .map(rel => ({
        id: rel.id,
        from_entity_id: rel.from_entity_id,
        to_entity_id: rel.to_entity_id,
        to_entity_name: rel.to_entity_name,
        to_entity_type: rel.to_entity_type,
        relation_type: rel.relation_type,
        notes: rel.notes,
        created_at: rel.created_at,
      }))

    // Load items and map notes to direct properties
    const itemsData = await $fetch<Array<{
      id: number
      relation_type: string
      notes: { quantity?: number, equipped?: boolean } | null
      name: string
      description: string | null
      metadata: { rarity?: string, type?: string } | null
      image_url: string | null
    }>>(`/api/entities/${npcId}/related/items`)
    npcItems.value = itemsData.map(item => ({
      id: item.id,
      relation_id: item.id,
      name: item.name,
      description: item.description,
      relation_type: item.relation_type,
      quantity: item.notes?.quantity ?? null,
      equipped: item.notes?.equipped ?? null,
      rarity: item.metadata?.rarity ?? null,
      image_url: item.image_url,
    }))

    // Load lore
    const loreData = await $fetch<Array<{ id: number, name: string, description: string | null, image_url: string | null }>>(`/api/entities/${npcId}/related/lore`)
    linkedLore.value = loreData
  }
  catch (e) {
    console.error('[NpcEditDialog] Failed to load relations:', e)
  }
}

async function refreshNpc() {
  if (npc.value?.id) {
    await Promise.all([
      loadRelations(npc.value.id),
      loadCounts(npc.value.id),
    ])
  }
}

function resetForm() {
  npc.value = null
  form.value = {
    name: '',
    description: '',
    location_id: null,
    metadata: {
      race: undefined,
      class: [] as string[],
      age: undefined,
      gender: undefined,
      type: [] as NpcType[],
      status: undefined as NpcStatus | undefined,
      notes: '',
      hp_current: undefined,
      hp_max: undefined,
      condition: undefined,
      initiative: undefined,
      tags: [] as string[],
    },
  }
  mapSyncData.value = null
  npcRelations.value = []
  factionMemberships.value = []
  npcItems.value = []
  linkedLore.value = []
  counts.value = {
    relations: 0,
    locations: 0,
    memberships: 0,
    items: 0,
    notes: 0,
    documents: 0,
    lore: 0,
    players: 0,
    hasStats: false,
  }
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

    if (npc.value) {
      // Update existing NPC
      const updated = await entitiesStore.updateNPC(npc.value.id, {
        name: form.value.name,
        description: form.value.description || null,
        location_id: form.value.location_id,
        metadata: form.value.metadata,
      })

      // Handle map sync if enabled
      if (mapSyncData.value && mapSyncData.value.locationId && mapSyncData.value.mapIds.length > 0) {
        await syncToMaps(npc.value.id, mapSyncData.value.mapIds)
      }

      emit('saved', updated)
    }
    else {
      // Create new NPC
      const created = await entitiesStore.createNPC(campaignId, {
        name: form.value.name,
        description: form.value.description || null,
        location_id: form.value.location_id,
        metadata: form.value.metadata,
      })

      // Upload create-mode image if one was selected
      if (createImageFile.value) {
        const fd = new FormData()
        fd.append('image', createImageFile.value)
        const imgResp = await fetch(`/api/entities/${created.id}/upload-image`, { method: 'POST', body: fd }).catch(() => null)
        if (imgResp?.ok) {
          const imgResult = await imgResp.json().catch(() => null)
          if (imgResult?.imageUrl) {
            created.image_url = imgResult.imageUrl
          }
        }
        createImageFile.value = null
      }

      // Force refetch so the new NPC appears with the uploaded image
      await entitiesStore.fetchNPCs(campaignId, true)
      if (created.image_url && entitiesStore.npcs) {
        const idx = entitiesStore.npcs.findIndex(n => n.id === created.id)
        if (idx !== -1) {
          entitiesStore.npcs[idx] = { ...entitiesStore.npcs[idx], image_url: created.image_url }
        }
      }

      // Handle map sync if enabled
      if (mapSyncData.value && mapSyncData.value.locationId && mapSyncData.value.mapIds.length > 0) {
        await syncToMaps(created.id, mapSyncData.value.mapIds)
      }

      emit('created', created)
    }

    // Save stats if dirty
    await statsTabRef.value?.saveStats()

    close()
  }
  catch (e) {
    console.error('[NpcEditDialog] Failed to save:', e)
  }
  finally {
    saving.value = false
  }
}

function close() {
  internalShow.value = false
}

// Sync NPC marker to selected maps - place inside location circle if available
async function syncToMaps(entityId: number, mapIds: number[]) {
  // Get maps that have an area (circle) for the selected location
  const locationId = form.value.location_id
  let mapsWithArea: Array<{ map_id: number, map_name: string, area_id: number }> = []
  let locationName = ''

  if (locationId) {
    try {
      mapsWithArea = await $fetch<Array<{ map_id: number, map_name: string, area_id: number }>>(
        `/api/locations/${locationId}/maps-with-area`,
      )
      // Get location name from API
      const location = await $fetch<{ name: string }>(`/api/locations/${locationId}`)
      locationName = location.name
    }
    catch (e) {
      console.error('[NpcEditDialog] Failed to get maps with area:', e)
    }
  }

  // Track maps where location is not present (marker placed in center)
  const mapsWithoutLocation: string[] = []

  // Get all maps to know their names for warning message
  let allMaps: Array<{ id: number, name: string }> = []
  try {
    allMaps = await $fetch<Array<{ id: number, name: string }>>('/api/maps', {
      query: { campaignId: campaignStore.activeCampaignId },
    })
  }
  catch (e) {
    console.error('[NpcEditDialog] Failed to get maps:', e)
  }

  for (const mapId of mapIds) {
    try {
      // Check if this map has an area for the location
      const areaInfo = mapsWithArea.find(m => m.map_id === mapId)

      if (areaInfo) {
        // Place marker inside the location circle (finds free spot automatically)
        // This API creates OR updates the marker position
        await $fetch(`/api/maps/${mapId}/place-in-area`, {
          method: 'POST',
          body: {
            entity_id: entityId,
            area_id: areaInfo.area_id,
          },
        })
      }
      else {
        // No area for this location on this map
        // Check if marker already exists
        const existingMarkers = await $fetch<Array<{ id: number }>>(`/api/maps/${mapId}/markers`, {
          query: { entityId },
        })

        if (existingMarkers.length === 0) {
          // Create a new marker at a default position (center of map)
          await $fetch(`/api/maps/${mapId}/markers`, {
            method: 'POST',
            body: {
              entity_id: entityId,
              x: 50,
              y: 50,
            },
          })
        }

        // Track this map for warning (location is not on this map)
        // Show warning for both new and existing markers
        if (locationId) {
          const mapInfo = allMaps.find(m => m.id === mapId)
          if (mapInfo) {
            mapsWithoutLocation.push(mapInfo.name)
          }
        }
      }
    }
    catch (e) {
      console.error(`[NpcEditDialog] Failed to sync to map ${mapId}:`, e)
    }
  }

  // Show warning if location was not found on some maps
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
// Relation Management
// ============================================================================
async function addNpcRelation(payload: { npcId: number, relationType: string, notes?: string }) {
  if (!npc.value) return

  addingRelation.value = true
  try {
    await $fetch(`/api/npcs/${npc.value.id}/relations`, {
      method: 'POST',
      body: {
        toEntityId: payload.npcId,
        relationType: payload.relationType,
        notes: payload.notes ? { text: payload.notes } : undefined,
      },
    })
    await loadRelations(npc.value.id)
    await loadCounts(npc.value.id)
    // Also update the other NPC's counts in the store (for card badges)
    entitiesStore.loadNpcCounts(payload.npcId)
  }
  catch (e) {
    console.error('[NpcEditDialog] Failed to add relation:', e)
  }
  finally {
    addingRelation.value = false
  }
}

async function addMembership(payload: { factionId: number, relationType: string, rank?: string }) {
  if (!npc.value) return

  addingMembership.value = true
  try {
    await $fetch('/api/entity-relations', {
      method: 'POST',
      body: {
        fromEntityId: npc.value.id,
        toEntityId: payload.factionId,
        relationType: payload.relationType,
        notes: payload.rank ? JSON.stringify({ rank: payload.rank }) : null,
      },
    })
    await loadRelations(npc.value.id)
    await loadCounts(npc.value.id)
  }
  catch (e) {
    console.error('[NpcEditDialog] Failed to add membership:', e)
  }
  finally {
    addingMembership.value = false
  }
}

async function updateMembership(payload: { membershipId: number, relationType: string, rank?: string }) {
  if (!npc.value) return

  try {
    await $fetch(`/api/entity-relations/${payload.membershipId}`, {
      method: 'PATCH',
      body: {
        relationType: payload.relationType,
        notes: payload.rank ? JSON.stringify({ rank: payload.rank }) : null,
      },
    })
    await loadRelations(npc.value.id)
  }
  catch (e) {
    console.error('[NpcEditDialog] Failed to update membership:', e)
  }
}

async function removeMembership(id: number) {
  if (!npc.value) return

  try {
    await $fetch(`/api/entity-relations/${id}`, {
      method: 'DELETE',
    })
    await loadRelations(npc.value.id)
    await loadCounts(npc.value.id)
  }
  catch (e) {
    console.error('[NpcEditDialog] Failed to remove membership:', e)
  }
}

async function removeNpcRelation(id: number) {
  if (!npc.value) return

  // Find the other NPC's ID before deleting
  const relation = npcRelations.value.find(r => r.id === id)
  const otherNpcId = relation?.related_npc_id

  try {
    await $fetch(`/api/entity-relations/${id}`, {
      method: 'DELETE',
    })
    await loadRelations(npc.value.id)
    await loadCounts(npc.value.id)
    // Also update the other NPC's counts in the store (for card badges)
    if (otherNpcId) {
      entitiesStore.loadNpcCounts(otherNpcId)
    }
  }
  catch (e) {
    console.error('[NpcEditDialog] Failed to remove NPC relation:', e)
  }
}

async function updateNpcRelation(payload: { relationId: number, relationType: string, notes?: string }) {
  if (!npc.value) return

  try {
    await $fetch(`/api/entity-relations/${payload.relationId}`, {
      method: 'PATCH',
      body: {
        relationType: payload.relationType,
        notes: payload.notes ? JSON.stringify({ text: payload.notes }) : null,
      },
    })
    await loadRelations(npc.value.id)
  }
  catch (e) {
    console.error('[NpcEditDialog] Failed to update NPC relation:', e)
  }
}

async function addItem(payload: { itemId: number, relationType?: string, quantity?: number, equipped?: boolean }) {
  if (!npc.value) return

  addingItem.value = true
  try {
    await $fetch(`/api/npcs/${npc.value.id}/items`, {
      method: 'POST',
      body: {
        itemId: payload.itemId,
        relationType: payload.relationType || 'owns',
        quantity: payload.quantity,
        equipped: payload.equipped,
      },
    })
    await loadRelations(npc.value.id)
    await loadCounts(npc.value.id)
  }
  catch (e) {
    console.error('[NpcEditDialog] Failed to add item:', e)
  }
  finally {
    addingItem.value = false
  }
}

async function updateItem(payload: { relationId: number, relationType?: string, quantity?: number, equipped?: boolean }) {
  if (!npc.value) return

  try {
    await $fetch(`/api/entity-relations/${payload.relationId}`, {
      method: 'PATCH',
      body: {
        relationType: payload.relationType,
        notes: JSON.stringify({
          quantity: payload.quantity,
          equipped: payload.equipped,
        }),
      },
    })
    await loadRelations(npc.value.id)
    await loadCounts(npc.value.id)
  }
  catch (e) {
    console.error('[NpcEditDialog] Failed to update item:', e)
  }
}

async function removeItem(id: number) {
  if (!npc.value) return

  try {
    await $fetch(`/api/entity-relations/${id}`, {
      method: 'DELETE',
    })
    await loadRelations(npc.value.id)
    await loadCounts(npc.value.id)
  }
  catch (e) {
    console.error('[NpcEditDialog] Failed to remove item:', e)
  }
}

async function addLore(loreId: number) {
  if (!npc.value) return

  loadingLore.value = true
  try {
    await $fetch('/api/entity-relations', {
      method: 'POST',
      body: {
        fromEntityId: npc.value.id,
        toEntityId: loreId,
        relationType: 'knows',
      },
    })
    await loadRelations(npc.value.id)
    await loadCounts(npc.value.id)
  }
  catch (e) {
    console.error('[NpcEditDialog] Failed to add lore:', e)
  }
  finally {
    loadingLore.value = false
  }
}

async function removeLore(relationId: number) {
  if (!npc.value) return

  try {
    await $fetch(`/api/entity-relations/${relationId}`, {
      method: 'DELETE',
    })
    await loadRelations(npc.value.id)
    await loadCounts(npc.value.id)
  }
  catch (e) {
    console.error('[NpcEditDialog] Failed to remove lore:', e)
  }
}

// ============================================================================
// Image Management
// ============================================================================
function triggerImageUpload() {
  fileInputRef.value?.click()
}

async function handleImageUpload(event: Event) {
  const target = event.target as HTMLInputElement
  const files = target.files
  if (!files || files.length === 0 || !npc.value) return

  uploadingImage.value = true
  try {
    const formData = new FormData()
    const file = files[0]
    if (file) {
      formData.append('image', file)
    }

    const response = await fetch(`/api/entities/${npc.value.id}/upload-image`, {
      method: 'POST',
      body: formData,
    })

    if (!response.ok) {
      throw new Error('Upload failed')
    }

    // Update image_url from upload response
    const result = await response.json()
    if (result.imageUrl && npc.value) {
      npc.value = { ...npc.value, image_url: result.imageUrl }
    }
    // Refresh list/card view so image shows even without save
    await entitiesStore.refreshNPC(npc.value!.id)
    await refreshNpc()
  }
  catch (error) {
    console.error('Failed to upload image:', error)
    showUploadError('image')
  }
  finally {
    uploadingImage.value = false
    if (target) target.value = ''
  }
}

async function deleteImage() {
  if (!npc.value?.image_url) return

  deletingImage.value = true
  try {
    await $fetch(`/api/entities/${npc.value.id}/delete-image`, { method: 'DELETE' })
    await refreshNpc()
  }
  catch (error) {
    console.error('Failed to delete image:', error)
    showImageError()
  }
  finally {
    deletingImage.value = false
  }
}

function downloadImage() {
  if (!npc.value?.image_url) return
  downloadImageFile(`/uploads/${npc.value.image_url}`, form.value.name)
}

function handleImagePreview(url: string, name: string) {
  previewImageUrl.value = url
  previewImageTitle.value = name
  showImagePreview.value = true
}

// ============================================================================
// Name Generation
// ============================================================================
// Icon helpers imported from ~/utils/npc-icons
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
.blur-image {
  filter: blur(4px);
  opacity: 0.6;
}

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
</style>
