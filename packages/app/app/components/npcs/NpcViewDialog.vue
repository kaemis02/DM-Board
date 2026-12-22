<template>
  <v-dialog v-model="internalShow" max-width="900" scrollable>
    <v-card v-if="npc">
      <!-- Header with Avatar & Name -->
      <v-card-title class="d-flex align-center pa-4">
        <v-avatar :size="64" class="mr-4">
          <v-img v-if="npc.image_url" :src="`/uploads/${npc.image_url}`" cover />
          <v-icon v-else icon="mdi-account" size="32" />
        </v-avatar>
        <div class="flex-grow-1">
          <h2 class="text-headline-medium">{{ npc.name }}</h2>
          <div class="text-body-medium text-medium-emphasis">
            <span v-if="npc.metadata?.race">{{ getRaceDisplayName(npc.metadata.race) }}</span>
            <span v-if="npc.metadata?.race && toArray(npc.metadata?.class).length"> • </span>
            <span v-if="toArray(npc.metadata?.class).length">{{ getClassesDisplay(npc.metadata?.class) }}</span>
          </div>
        </div>
        <SharedPinButton v-if="npc?.id" :entity-id="npc.id" variant="icon" size="small" />
      </v-card-title>

      <v-divider />

      <!-- 3 Main Tabs -->
      <v-tabs v-model="activeTab" bg-color="surface" show-arrows>
        <v-tab value="overview">
          <v-icon start>mdi-information</v-icon>
          {{ $t('common.details') }}
        </v-tab>
        <v-tab value="stats">
          <v-icon start>mdi-clipboard-list-outline</v-icon>
          {{ $t('entityStats.title') }}
          <v-chip v-if="counts?.hasStats" size="x-small" class="ml-2" color="primary">
            <v-icon size="x-small">mdi-check</v-icon>
          </v-chip>
        </v-tab>
        <v-tab value="documents">
          <v-icon start>mdi-file-document</v-icon>
          {{ $t('documents.title') }}
          <v-chip v-if="images.length + documents.length" size="x-small" class="ml-2">{{ images.length + documents.length }}</v-chip>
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
          <!-- OVERVIEW TAB: 2-column layout -->
          <v-window-item value="overview">
            <v-row class="ma-0">
              <!-- LEFT column: image + type chips + description + notes + metadata -->
              <v-col cols="12" md="5" class="pa-4">
                <!-- Large image -->
                <div class="text-center mb-4">
                  <v-avatar
                    size="160"
                    rounded="lg"
                    style="border: 2px solid rgba(100,130,255,0.15)"
                  >
                    <v-img v-if="npc.image_url" :src="`/uploads/${npc.image_url}`" cover />
                    <v-icon v-else icon="mdi-account" size="80" color="grey" />
                  </v-avatar>
                </div>

                <!-- Type & Status chips -->
                <div v-if="toArray(npc.metadata?.type).length || npc.metadata?.status" class="d-flex flex-wrap ga-1 mb-3">
                  <v-chip
                    v-for="tp in toArray(npc.metadata?.type)"
                    :key="tp"
                    :prepend-icon="getNpcTypeIcon(tp)"
                    size="small"
                    color="primary"
                    variant="tonal"
                  >
                    {{ $t(`npcs.types.${tp}`) }}
                  </v-chip>
                  <v-chip
                    v-if="npc.metadata?.status"
                    :prepend-icon="getNpcStatusIcon(npc.metadata.status)"
                    :color="getNpcStatusColor(npc.metadata.status)"
                    size="small"
                    variant="flat"
                  >
                    {{ $t(`npcs.statuses.${npc.metadata.status}`) }}
                  </v-chip>
                </div>

                <!-- Description -->
                <p v-if="npc.description" class="text-body-medium mb-3" style="white-space: pre-wrap">{{ npc.description }}</p>

                <!-- Notes -->
                <div v-if="npc.metadata?.notes" class="mb-3">
                  <div class="text-body-small text-medium-emphasis mb-1">{{ $t('npcs.notes') }}</div>
                  <p class="text-body-medium" style="white-space: pre-wrap; max-height: 150px; overflow-y: auto">{{ npc.metadata.notes }}</p>
                </div>

                <!-- Compact metadata -->
                <div class="d-flex flex-column" style="gap: 6px">
                  <div v-if="npc.metadata?.location" class="d-flex align-center text-body-small">
                    <v-icon size="14" class="mr-2" color="primary">mdi-map-marker</v-icon>
                    {{ npc.metadata.location }}
                  </div>
                  <div v-if="npc.metadata?.age" class="d-flex align-center text-body-small">
                    <v-icon size="14" class="mr-2">mdi-calendar</v-icon>
                    {{ $t('npcs.age') }}: {{ npc.metadata.age }}
                  </div>
                  <div v-if="npc.metadata?.gender" class="d-flex align-center text-body-small">
                    <v-icon size="14" class="mr-2">mdi-gender-male-female</v-icon>
                    {{ $t(`npcs.genders.${npc.metadata.gender}`) }}
                  </div>
                </div>

                <!-- Factions -->
                <div v-if="counts?.factions?.length" class="mt-3">
                  <div class="text-body-small text-medium-emphasis mb-1">{{ $t('npcs.faction', counts.factions.length) }}</div>
                  <div class="d-flex flex-wrap" style="gap: 6px">
                    <v-chip
                      v-for="faction in counts.factions"
                      :key="faction.id"
                      size="small"
                      variant="tonal"
                      color="secondary"
                    >
                      {{ faction.name }}
                      <span class="text-body-small ml-1 opacity-70">({{ translateMembershipType(faction.relationType) }})</span>
                    </v-chip>
                  </div>
                </div>
              </v-col>

              <!-- RIGHT column: HP panel + combat chips + tags + backlinks -->
              <v-col cols="12" md="7" class="pa-4" style="border-left: 1px solid rgba(var(--dm-accent-rgb),0.14)">
                <!-- Empty-state when no combat stats -->
                <div
                  v-if="!npc.metadata?.hp_max && npc.metadata?.initiative == null && !npc.metadata?.condition"
                  class="d-flex flex-column align-center justify-center pa-6 text-medium-emphasis"
                  style="min-height: 120px; opacity: 0.6"
                >
                  <v-icon size="36" class="mb-2" color="primary">mdi-sword-cross</v-icon>
                  <div class="text-body-small">{{ $t('npcs.noCombatStats') }}</div>
                </div>

                <!-- HP Panel -->
                <div v-if="npc.metadata?.hp_max" class="mb-4">
                  <h3 class="text-title-medium font-weight-bold mb-3">
                    <v-icon size="small" class="mr-1" :color="dialogHpColor">mdi-heart</v-icon>
                    {{ $t('npcs.hp') }}
                  </h3>
                  <v-card variant="tonal" :color="dialogHpColor" class="pa-4">
                    <div class="d-flex align-center justify-space-between">
                      <v-btn
                        icon="mdi-minus"
                        size="large"
                        variant="tonal"
                        :color="dialogHpColor"
                        @click="dialogAdjustHp(-1)"
                      />
                      <div class="text-center flex-grow-1" @click="dialogOpenHpEdit">
                        <div v-if="dialogHpEditMode" class="d-flex justify-center align-center">
                          <input
                            ref="dialogHpInputRef"
                            v-model.number="dialogLocalHp"
                            type="number"
                            class="dialog-hp-input"
                            :min="0"
                            :max="npc.metadata.hp_max"
                            @blur="dialogOnHpBlur"
                            @keydown.enter="dialogOnHpBlur"
                            @keydown.esc="dialogHpEditMode = false"
                          />
                        </div>
                        <div v-else style="cursor: text">
                          <span class="dialog-hp-score" :style="`color: rgb(var(--v-theme-${dialogHpColor}))`">{{ dialogLocalHp }}</span>
                          <span class="dialog-hp-max text-medium-emphasis"> / {{ npc.metadata.hp_max }}</span>
                        </div>
                        <div class="text-body-small text-medium-emphasis mt-1">{{ $t('npcs.hp') }}</div>
                      </div>
                      <v-btn
                        icon="mdi-plus"
                        size="large"
                        variant="tonal"
                        :color="dialogHpColor"
                        @click="dialogAdjustHp(1)"
                      />
                    </div>
                    <v-progress-linear
                      :model-value="dialogHpPercent"
                      :color="dialogHpColor"
                      bg-color="rgba(0,0,0,0.2)"
                      rounded
                      height="8"
                      class="mt-3"
                    />
                  </v-card>
                </div>

                <!-- Initiative & Condition -->
                <div v-if="npc.metadata?.initiative != null || npc.metadata?.condition" class="d-flex flex-wrap ga-2 mb-4">
                  <v-chip
                    v-if="npc.metadata?.initiative != null"
                    size="small"
                    color="warning"
                    variant="tonal"
                    prepend-icon="mdi-sword"
                  >
                    {{ $t('npcs.initiative') }}: {{ npc.metadata.initiative }}
                  </v-chip>
                  <v-chip v-if="npc.metadata?.condition" size="small" color="purple" variant="tonal">
                    {{ npc.metadata.condition }}
                  </v-chip>
                </div>

                <!-- Board backlinks -->
                <SharedEntityBacklinks v-if="npc" :entity-id="npc.id" />
                <!-- Reference Data links -->
                <ReferenceRefDataLinksSection v-if="npc" :entity-id="npc.id" class="mt-4" />
              </v-col>
            </v-row>
          </v-window-item>

          <!-- STATS TAB -->
          <v-window-item value="stats" eager>
            <SharedEntityStatsTab
              v-if="npc"
              :entity-id="npc.id"
              readonly
              quick-attributes
            />
          </v-window-item>

          <!-- WORLD TAB: all relations merged with section headers -->
          <v-window-item value="world">
            <div v-if="loading" class="text-center py-8">
              <v-progress-circular indeterminate color="primary" />
            </div>
            <div v-else class="pa-4">
              <!-- NPC Relations -->
              <div class="mb-4">
                <div class="common-world-section-title"><v-icon size="small" class="mr-2">mdi-account-group</v-icon>{{ $t('npcs.npcRelations') }}</div>
                <template v-if="relations.length > 0">
                  <v-list lines="two" class="mb-2">
                    <v-list-item
                      v-for="rel in relations"
                      :key="rel.relation_id"
                      style="cursor: pointer"
                      @click="openEntityWindow('npc', rel.related_npc_id, rel.related_npc_name)"
                    >
                      <template #prepend>
                        <v-avatar color="primary" size="40">
                          <v-img v-if="rel.image_url" :src="`/uploads/${rel.image_url}`" />
                          <v-icon v-else size="20">mdi-account</v-icon>
                        </v-avatar>
                      </template>
                      <v-list-item-title class="font-weight-medium">{{ rel.related_npc_name }}</v-list-item-title>
                      <v-list-item-subtitle>
                        <div class="d-flex align-center ga-2 mt-1">
                          <v-chip size="x-small" color="primary" variant="tonal">
                            {{ $t(`npcs.npcRelationTypes.${rel.relation_type}`, rel.relation_type) }}
                          </v-chip>
                          <span v-if="getNotesText(rel.notes)" class="text-body-small">{{ getNotesText(rel.notes) }}</span>
                        </div>
                      </v-list-item-subtitle>
                    </v-list-item>
                  </v-list>
                </template>
                <p v-else class="text-body-small text-medium-emphasis ml-1 mb-1">{{ $t('common.noLinkedNpcs') }}</p>
              </div>
              <v-divider class="mb-4" />

              <!-- Locations -->
              <div class="mb-4">
                <div class="common-world-section-title"><v-icon size="small" class="mr-2">mdi-map-marker</v-icon>{{ $t('nav.locations') }}</div>
                <EntityRelationsList
                  :entities="locations"
                  :loading="false"
                  entity-type="location"
                  :empty-message="$t('common.noLinkedLocations')"
                  @click="(id) => { const e = locations.find(l => l.id === id); openEntityWindow('location', id, e?.name ?? '') }"
                />
              </div>
              <v-divider class="mb-4" />

              <!-- Factions -->
              <div class="mb-4">
                <div class="common-world-section-title"><v-icon size="small" class="mr-2">mdi-shield-account</v-icon>{{ $t('nav.factions') }}</div>
                <div v-if="!counts?.factions?.length" class="d-flex justify-center align-center py-3 text-medium-emphasis">
                  <v-icon size="20" color="grey-darken-1" class="mr-2">mdi-shield-account</v-icon>
                  <span class="text-body-2">{{ $t('common.noLinkedFactions') }}</span>
                </div>
                <div v-else class="d-flex flex-wrap ga-1">
                  <v-chip v-for="faction in counts.factions" :key="faction.id" size="small" variant="tonal" color="secondary">
                    {{ faction.name }}
                  </v-chip>
                </div>
              </div>
              <v-divider class="mb-4" />

              <!-- Items -->
              <div class="mb-4">
                <div class="common-world-section-title"><v-icon size="small" class="mr-2">mdi-treasure-chest</v-icon>{{ $t('nav.items') }}</div>
                <EntityRelationsList
                  :entities="items"
                  :loading="false"
                  entity-type="item"
                  :empty-message="$t('common.noLinkedItems')"
                  @click="(id) => { const e = items.find(i => i.id === id); openEntityWindow('item', id, e?.name ?? '') }"
                />
              </div>
              <v-divider class="mb-4" />

              <!-- Lore -->
              <div class="mb-4">
                <div class="common-world-section-title"><v-icon size="small" class="mr-2">mdi-book-open-variant</v-icon>{{ $t('nav.lore') }}</div>
                <EntityRelationsList
                  :entities="loreEntries"
                  :loading="false"
                  entity-type="lore"
                  :empty-message="$t('common.noLinkedLore')"
                  :show-relation-type="false"
                  @click="(id) => { const e = loreEntries.find(l => l.id === id); openEntityWindow('lore', id, e?.name ?? '') }"
                />
              </div>
              <v-divider class="mb-4" />

              <!-- Players -->
              <div class="mb-4">
                <div class="common-world-section-title"><v-icon size="small" class="mr-2">mdi-account-star</v-icon>{{ $t('nav.players') }}</div>
                <EntityRelationsList
                  :entities="players"
                  :loading="false"
                  entity-type="player"
                  :empty-message="$t('common.noLinkedPlayers')"
                  :show-relation-type="false"
                  @click="(id) => { const e = players.find(p => p.id === id); openEntityWindow('player', id, e?.name ?? '') }"
                />
              </div>
            </div>
          </v-window-item>
          <!-- DOCUMENTS TAB (unified: images + documents) -->
          <v-window-item value="documents">
            <div class="pa-4">
              <EntityDocuments
                v-if="npc"
                :entity-id="npc.id"
                :images="images"
                readonly
              />
            </div>
          </v-window-item>
        </v-window>
      </v-card-text>

      <v-divider />

      <v-card-actions>
        <v-btn variant="text" prepend-icon="mdi-pencil" @click="$emit('edit', npc)">
          {{ $t('common.edit') }}
        </v-btn>
        <v-spacer />
        <v-btn variant="text" @click="close">{{ $t('common.close') }}</v-btn>
      </v-card-actions>
    </v-card>

    <!-- Image Preview Dialog -->
    <v-dialog v-model="showImagePreview" max-width="800">
      <v-card v-if="previewImage">
        <v-img :src="`/uploads/${previewImage.image_url}`" />
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="showImagePreview = false">{{ $t('common.close') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-dialog>
</template>

<script setup lang="ts">
import type { NPC } from '~~/types/npc'
import EntityRelationsList from '~/components/shared/EntityRelationsList.vue'
import EntityDocumentsView from '~/components/shared/EntityDocumentsView.vue'
import EntityImageGalleryView from '~/components/shared/EntityImageGalleryView.vue'
import SharedEntityStatsTab from '~/components/shared/EntityStatsTab.vue'
import EntityDocuments from '~/components/shared/EntityDocuments.vue'
import { getNpcTypeIcon, getNpcStatusIcon, getNpcStatusColor } from '~/utils/npc-icons'
import { toArray } from '~/utils/array'

const { open: openWindow } = useWindowManager()

function openEntityWindow(kind: string, id: number, name: string) {
  openWindow({
    id: `entity-${kind}-${id}`,
    resourceKey: `entity-${kind}-${id}`,
    title: name,
    x: Math.round(window.innerWidth / 2 - 200),
    y: Math.round(window.innerHeight / 2 - 250),
    width: 400,
    height: 500,
    meta: { entityKind: kind, entityId: id },
  })
}

interface Props {
  show: boolean
  npc: NPC | null
  races?: Array<{ name: string, name_de?: string | null, name_en?: string | null }>
  classes?: Array<{ name: string, name_de?: string | null, name_en?: string | null }>
  canGoBack?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  races: () => [],
  classes: () => [],
  canGoBack: false,
})

const emit = defineEmits<{
  'update:show': [value: boolean]
  'edit': [npc: NPC]
  'view-npc': [npcId: number]
  'view-item': [itemId: number]
  'view-location': [locationId: number]
  'go-back': []
}>()

const { t, te } = useI18n()
const { getCounts } = useNpcCounts()

// Translate membership type
function translateMembershipType(type: string): string {
  const key = `factions.membershipTypes.${type}`
  return te(key) ? t(key) : type
}

const internalShow = computed({
  get: () => props.show,
  set: value => emit('update:show', value),
})

const activeTab = ref('overview')
const loading = ref(false)

// Reactive counts
const counts = computed(() => (props.npc ? getCounts(props.npc.id) || props.npc._counts : undefined))

const worldCount = computed(() =>
  relations.value.length
  + items.value.length
  + locations.value.length
  + (counts.value?.factions?.length || 0)
  + loreEntries.value.length
  + players.value.length,
)

// Data refs
const relations = ref<
  Array<{
    relation_id: number
    related_npc_id: number
    related_npc_name: string
    relation_type: string
    notes?: string
    image_url?: string
  }>
>([])
const items = ref<
  Array<{
    id: number
    relation_id: number
    name: string
    description?: string
    relation_type?: string
    quantity?: number
    equipped?: boolean
    image_url?: string
    rarity?: string
  }>
>([])
const locations = ref<
  Array<{
    id: number
    relation_id: number
    name: string
    description?: string
    relation_type?: string
    image_url?: string
    type?: string
    region?: string
  }>
>([])
const documents = ref<Array<{ id: number, title: string, content: string }>>([])
const images = ref<Array<{ id: number, image_url: string, is_primary: boolean }>>([])
const loreEntries = ref<
  Array<{ id: number, name: string, description: string | null, image_url: string | null }>
>([])
const players = ref<
  Array<{ id: number, name: string, image_url: string | null }>
>([])

// Image preview
const showImagePreview = ref(false)
const previewImage = ref<{ id: number, image_url: string, is_primary: boolean } | null>(null)

function openImagePreview(image: { id: number, image_url: string, is_primary: boolean }) {
  previewImage.value = image
  showImagePreview.value = true
}

// Extract text from notes (can be string, object with text property, or null)
// Also handles double-encoded JSON strings from legacy data
function getNotesText(notes: string | Record<string, unknown> | null | undefined): string {
  if (!notes) return ''
  if (typeof notes === 'object' && 'text' in notes) return String(notes.text)
  if (typeof notes === 'string') {
    if (notes.startsWith('{')) {
      try {
        const parsed = JSON.parse(notes)
        if (parsed && typeof parsed === 'object' && 'text' in parsed) {
          return String(parsed.text)
        }
      }
      catch {
        // Not valid JSON, return as-is
      }
    }
    return notes
  }
  return ''
}

// Load data when NPC changes OR dialog becomes visible (to refresh after edit)
watch(
  () => [props.show, props.npc] as const,
  async ([isVisible, newNpc]) => {
    if (!isVisible || !newNpc) return

    loading.value = true
    try {
      // Load all data in parallel
      const [relationsData, itemsData, locationsData, documentsData, imagesData, loreData, playersData] = await Promise.all([
        $fetch<
          Array<{
            relation_id: number
            related_npc_id: number
            related_npc_name: string
            relation_type: string
            notes?: string
            image_url?: string
          }>
        >(`/api/npcs/${newNpc.id}/relations`).catch((error) => {
          console.error('Failed to load relations:', error)
          return []
        }),
        $fetch<
          Array<{
            id: number
            relation_id: number
            name: string
            description?: string
            relation_type?: string
            quantity?: number
            equipped?: boolean
            image_url?: string
            rarity?: string
          }>
        >(`/api/entities/${newNpc.id}/related/items`).catch((error) => {
          console.error('Failed to load items:', error)
          return []
        }),
        $fetch<
          Array<{
            id: number
            name: string
            description?: string
            relation_type?: string
            image_url?: string
            metadata?: { type?: string, region?: string } | null
          }>
        >(`/api/entities/${newNpc.id}/related/locations`)
          .then(data =>
            data.map(loc => ({
              id: loc.id,
              relation_id: loc.id,
              name: loc.name,
              description: loc.description || undefined,
              relation_type: loc.relation_type,
              image_url: loc.image_url || undefined,
              type: loc.metadata?.type,
              region: loc.metadata?.region,
            })),
          )
          .catch((error) => {
            console.error('Failed to load locations:', error)
            return []
          }),
        $fetch<Array<{ id: number, title: string, content: string }>>(`/api/entities/${newNpc.id}/documents`, { query: { exclude_type: 'character_sheet' } }).catch(
          (error) => {
            console.error('Failed to load documents:', error)
            return []
          },
        ),
        $fetch<Array<{ id: number, image_url: string, is_primary: boolean }>>(
          `/api/entity-images/${newNpc.id}`,
        ).catch((error) => {
          console.error('Failed to load images:', error)
          return []
        }),
        $fetch<
          Array<{ id: number, name: string, description: string | null, image_url: string | null }>
        >(`/api/entities/${newNpc.id}/related/lore`).catch((error) => {
          console.error('Failed to load lore:', error)
          return []
        }),
        $fetch<
          Array<{ id: number, name: string, image_url: string | null }>
        >(`/api/npcs/${newNpc.id}/linked-players`).catch((error) => {
          console.error('Failed to load players:', error)
          return []
        }),
      ])

      relations.value = relationsData
      items.value = itemsData
      locations.value = locationsData
      documents.value = documentsData
      images.value = imagesData
      loreEntries.value = loreData
      players.value = playersData
    }
    finally {
      loading.value = false
    }
  },
  { immediate: true },
)

function close() {
  emit('update:show', false)
}

// Dialog HP quick-edit
const dialogLocalHp = ref(0)
const dialogHpEditMode = ref(false)
const dialogHpInputRef = ref<HTMLInputElement | null>(null)

watch(
  () => props.npc?.metadata?.hp_current,
  (v) => { if (v !== undefined && v !== null) dialogLocalHp.value = v },
  { immediate: true },
)
watch(
  () => props.npc,
  (n) => {
    if (n) dialogLocalHp.value = n.metadata?.hp_current ?? n.metadata?.hp_max ?? 0
  },
  { immediate: true },
)

const dialogHpPercent = computed(() => {
  const max = props.npc?.metadata?.hp_max
  if (!max) return 0
  return Math.max(0, Math.min(100, Math.round((dialogLocalHp.value / max) * 100)))
})
const dialogHpColor = computed(() =>
  dialogHpPercent.value > 60 ? 'success' : dialogHpPercent.value > 25 ? 'warning' : 'error',
)

function dialogAdjustHp(delta: number) {
  const max = props.npc?.metadata?.hp_max ?? 999
  dialogLocalHp.value = Math.max(0, Math.min(max, dialogLocalHp.value + delta))
  dialogSubmitHp()
}

function dialogOpenHpEdit() {
  dialogHpEditMode.value = true
  nextTick(() => dialogHpInputRef.value?.focus())
}

function dialogOnHpBlur() {
  const max = props.npc?.metadata?.hp_max ?? 999
  dialogLocalHp.value = Math.max(0, Math.min(max, dialogLocalHp.value || 0))
  dialogHpEditMode.value = false
  dialogSubmitHp()
}

async function dialogSubmitHp() {
  if (!props.npc) return
  try {
    await $fetch(`/api/npcs/${props.npc.id}`, {
      method: 'PATCH',
      body: { metadata: { ...props.npc.metadata, hp_current: dialogLocalHp.value } },
    })
  }
  catch { /* silent */ }
}

// Helper functions
function getRaceDisplayName(raceName: string): string {
  const race = props.races.find(r => r.name === raceName)
  if (!race) return raceName
  if (race.name_de && race.name_en) {
    return race.name_en
  }
  return race.name
}

function getClassesDisplay(val: string | string[] | undefined): string {
  return toArray(val).map(c => getClassDisplayName(c)).join(', ')
}

function getClassDisplayName(className: string): string {
  const classData = props.classes.find(c => c.name === className)
  if (!classData) return className
  if (classData.name_de && classData.name_en) {
    return classData.name_en
  }
  return classData.name
}

// getNpcTypeIcon, getNpcStatusIcon, getNpcStatusColor imported from ~/utils/npc-icons
</script>

<style scoped>
.dialog-hp-score {
  font-size: 2.5rem;
  font-weight: 700;
  line-height: 1;
}

.dialog-hp-max {
  font-size: 1.25rem;
  font-weight: 400;
}

.dialog-hp-input {
  width: 72px;
  text-align: center;
  font-size: 2rem;
  font-weight: 700;
  background: rgba(var(--v-theme-surface), 0.9);
  border: 2px solid currentColor;
  border-radius: 8px;
  padding: 4px 8px;
  color: inherit;
  outline: none;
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
