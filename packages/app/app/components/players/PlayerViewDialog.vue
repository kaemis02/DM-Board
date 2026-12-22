<template>
  <v-dialog v-model="internalShow" max-width="900" scrollable>
    <v-card v-if="player">
      <!-- Header with Avatar & Name -->
      <v-card-title class="d-flex align-center pa-4">
        <v-avatar :size="64" class="mr-4">
          <v-img v-if="player.image_url" :src="`/uploads/${player.image_url}`" cover />
          <v-icon v-else icon="mdi-account-star" size="32" />
        </v-avatar>
        <div class="flex-grow-1">
          <!-- Player Name (human) is primary -->
          <h2 class="text-headline-medium">{{ player.metadata?.player_name || player.name }}</h2>
          <!-- Character name as subtitle if player_name exists -->
          <div v-if="player.metadata?.player_name" class="text-body-medium text-medium-emphasis">
            <v-icon size="x-small" class="mr-1">mdi-sword-cross</v-icon>
            {{ player.name }}
          </div>
        </div>
        <!-- Inspiration Badge -->
        <v-chip
          v-if="(player.metadata?.inspiration || 0) > 0"
          color="warning"
          variant="flat"
          size="large"
          class="mr-4"
        >
          <v-icon start>mdi-star</v-icon>
          {{ player.metadata?.inspiration || 0 }} {{ $t('players.inspiration') }}
        </v-chip>
        <SharedPinButton v-if="player?.id" :entity-id="player.id" variant="icon" size="small" />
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
              <!-- LEFT column: image + description + contact info + notes -->
              <v-col cols="12" md="5" class="pa-4">
                <!-- Large image -->
                <div class="text-center mb-4">
                  <v-avatar
                    size="160"
                    rounded="lg"
                    style="border: 2px solid rgba(100,130,255,0.15)"
                  >
                    <v-img v-if="player.image_url" :src="`/uploads/${player.image_url}`" cover />
                    <v-icon v-else icon="mdi-account-star" size="80" color="grey" />
                  </v-avatar>
                </div>

                <!-- Description -->
                <p v-if="player.description" class="text-body-medium mb-3" style="white-space: pre-wrap">{{ player.description }}</p>

                <!-- Contact Info -->
                <div class="d-flex flex-column" style="gap: 6px">
                  <div v-if="player.metadata?.email" class="d-flex align-center text-body-small">
                    <v-icon size="14" class="mr-2" color="primary">mdi-email</v-icon>
                    <a :href="`mailto:${player.metadata.email}`" class="text-decoration-none">{{ player.metadata.email }}</a>
                  </div>
                  <div v-if="player.metadata?.discord" class="d-flex align-center text-body-small">
                    <v-icon size="14" class="mr-2" color="primary">mdi-discord</v-icon>
                    {{ player.metadata.discord }}
                  </div>
                  <div v-if="player.metadata?.phone" class="d-flex align-center text-body-small">
                    <v-icon size="14" class="mr-2" color="primary">mdi-phone</v-icon>
                    <a :href="`tel:${player.metadata.phone}`" class="text-decoration-none">{{ player.metadata.phone }}</a>
                  </div>
                </div>

                <!-- Notes -->
                <div v-if="player.metadata?.notes" class="mt-3">
                  <div class="text-body-small text-medium-emphasis mb-1">{{ $t('players.notes') }}</div>
                  <p class="text-body-medium" style="white-space: pre-wrap; max-height: 150px; overflow-y: auto">{{ player.metadata.notes }}</p>
                </div>
              </v-col>

              <!-- RIGHT column: HP panel + backlinks -->
              <v-col cols="12" md="7" class="pa-4" style="border-left: 1px solid rgba(100,130,255,0.1)">
                <!-- HP Panel -->
                <div v-if="player.metadata?.hp_max" class="mb-4">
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
                            :max="player.metadata.hp_max"
                            @blur="dialogOnHpBlur"
                            @keydown.enter="dialogOnHpBlur"
                            @keydown.esc="dialogHpEditMode = false"
                          />
                        </div>
                        <div v-else style="cursor: text">
                          <span class="dialog-hp-score" :style="`color: rgb(var(--v-theme-${dialogHpColor}))`">{{ dialogLocalHp }}</span>
                          <span class="dialog-hp-max text-medium-emphasis"> / {{ player.metadata.hp_max }}</span>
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

                <!-- Board backlinks -->
                <SharedEntityBacklinks v-if="player" :entity-id="player.id" />
                <!-- Reference Data links -->
                <ReferenceRefDataLinksSection v-if="player" :entity-id="player.id" class="mt-4" />
              </v-col>
            </v-row>
          </v-window-item>

          <!-- STATS TAB -->
          <v-window-item value="stats" eager>
            <SharedEntityStatsTab
              v-if="player"
              :entity-id="player.id"
              entity-type="player"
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
              <!-- Characters (NPCs) -->
              <div class="mb-4">
                <div class="common-world-section-title"><v-icon size="small" class="mr-2">mdi-account-group</v-icon>{{ $t('players.characters') }}</div>
                <EntityRelationsList
                  :entities="characters"
                  :loading="false"
                  entity-type="npc"
                  :empty-message="$t('common.noLinkedNpcs')"
                  @click="$emit('view-npc', $event)"
                />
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
                  @click="$emit('view-item', $event)"
                />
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
                  @click="$emit('view-location', $event)"
                />
              </div>
              <v-divider class="mb-4" />

              <!-- Factions -->
              <div class="mb-4">
                <div class="common-world-section-title"><v-icon size="small" class="mr-2">mdi-shield-account</v-icon>{{ $t('nav.factions') }}</div>
                <EntityRelationsList
                  :entities="factions"
                  :loading="false"
                  entity-type="faction"
                  :empty-message="$t('common.noLinkedFactions')"
                  @click="$emit('view-faction', $event)"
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
                  :clickable="false"
                />
              </div>
            </div>
          </v-window-item>

          <!-- DOCUMENTS TAB (unified: images + documents) -->
          <v-window-item value="documents">
            <div class="pa-4">
              <EntityDocuments
                v-if="player"
                :entity-id="player.id"
                :images="images"
                readonly
              />
            </div>
          </v-window-item>
        </v-window>
      </v-card-text>

      <v-divider />

      <v-card-actions>
        <v-btn variant="text" prepend-icon="mdi-pencil" @click="$emit('edit', player)">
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
import type { Player } from '~~/types/player'
import EntityRelationsList from '~/components/shared/EntityRelationsList.vue'
import EntityDocumentsView from '~/components/shared/EntityDocumentsView.vue'
import EntityImageGalleryView from '~/components/shared/EntityImageGalleryView.vue'
import SharedEntityStatsTab from '~/components/shared/EntityStatsTab.vue'
import EntityDocuments from '~/components/shared/EntityDocuments.vue'

interface Props {
  show: boolean
  player: Player | null
}

const props = defineProps<Props>()

const emit = defineEmits<{
  'update:show': [value: boolean]
  'edit': [player: Player]
  'view-npc': [npcId: number]
  'view-item': [itemId: number]
  'view-location': [locationId: number]
  'view-faction': [factionId: number]
}>()

const { getCounts, loadPlayerCounts } = usePlayerCounts()

const internalShow = computed({
  get: () => props.show,
  set: value => emit('update:show', value),
})

const activeTab = ref('overview')
const loading = ref(false)

// Reactive counts - use getCounts() with fallback to _counts
const counts = computed(() => (props.player ? getCounts(props.player.id) || props.player._counts : undefined))

const worldCount = computed(() =>
  characters.value.length
  + items.value.length
  + locations.value.length
  + factions.value.length
  + loreEntries.value.length,
)

// Data refs
const characters = ref<
  Array<{
    id: number
    relation_id: number
    name: string
    description?: string
    image_url?: string
  }>
>([])
const items = ref<
  Array<{
    id: number
    relation_id: number
    name: string
    description?: string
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
    image_url?: string
  }>
>([])
const factions = ref<
  Array<{
    id: number
    relation_id: number
    name: string
    description?: string
    image_url?: string
  }>
>([])
const loreEntries = ref<
  Array<{
    id: number
    name: string
    description?: string | null
    image_url?: string | null
  }>
>([])
const documents = ref<Array<{ id: number, title: string, content: string }>>([])
const images = ref<Array<{ id: number, image_url: string, is_primary: boolean }>>([])

// Image preview
const showImagePreview = ref(false)
const previewImage = ref<{ id: number, image_url: string, is_primary: boolean } | null>(null)

function openImagePreview(image: { id: number, image_url: string, is_primary: boolean }) {
  previewImage.value = image
  showImagePreview.value = true
}

// Load data when player changes OR dialog becomes visible (to refresh after edit)
watch(
  () => [props.show, props.player] as const,
  async ([isVisible, newPlayer]) => {
    if (!isVisible || !newPlayer) return

    // Load counts if not already cached
    if (!getCounts(newPlayer.id)) {
      loadPlayerCounts(newPlayer)
    }

    loading.value = true
    try {
      // Load all data in parallel
      const [charactersData, itemsData, locationsData, factionsData, loreData, documentsData, imagesData]
        = await Promise.all([
          // Characters (NPCs linked to this player)
          $fetch<
            Array<{
              id: number
              name: string
              description?: string
              image_url?: string
            }>
          >(`/api/entities/${newPlayer.id}/related/npcs`)
            .then(data =>
              data.map(npc => ({
                ...npc,
                relation_id: npc.id,
              })),
            )
            .catch((error) => {
              console.error('Failed to load characters:', error)
              return []
            }),
          // Items
          $fetch<
            Array<{
              id: number
              name: string
              description?: string
              image_url?: string
              rarity?: string
            }>
          >(`/api/entities/${newPlayer.id}/related/items`)
            .then(data =>
              data.map(item => ({
                ...item,
                relation_id: item.id,
              })),
            )
            .catch((error) => {
              console.error('Failed to load items:', error)
              return []
            }),
          // Locations
          $fetch<
            Array<{
              id: number
              name: string
              description?: string
              image_url?: string
            }>
          >(`/api/entities/${newPlayer.id}/related/locations`)
            .then(data =>
              data.map(loc => ({
                ...loc,
                relation_id: loc.id,
              })),
            )
            .catch((error) => {
              console.error('Failed to load locations:', error)
              return []
            }),
          // Factions
          $fetch<
            Array<{
              id: number
              name: string
              description?: string
              image_url?: string
            }>
          >(`/api/entities/${newPlayer.id}/related/factions`)
            .then(data =>
              data.map(fac => ({
                ...fac,
                relation_id: fac.id,
              })),
            )
            .catch((error) => {
              console.error('Failed to load factions:', error)
              return []
            }),
          // Lore
          $fetch<
            Array<{
              id: number
              name: string
              description: string | null
              image_url: string | null
            }>
          >(`/api/entities/${newPlayer.id}/related/lore`).catch((error) => {
            console.error('Failed to load lore:', error)
            return []
          }),
          // Documents (exclude character sheets — those are in Stats tab)
          $fetch<Array<{ id: number, title: string, content: string }>>(
            `/api/entities/${newPlayer.id}/documents`,
            { query: { exclude_type: 'character_sheet' } },
          ).catch((error) => {
            console.error('Failed to load documents:', error)
            return []
          }),
          // Images
          $fetch<Array<{ id: number, image_url: string, is_primary: boolean }>>(
            `/api/entity-images/${newPlayer.id}`,
          ).catch((error) => {
            console.error('Failed to load images:', error)
            return []
          }),
        ])

      characters.value = charactersData
      items.value = itemsData
      locations.value = locationsData
      factions.value = factionsData
      loreEntries.value = loreData
      documents.value = documentsData
      images.value = imagesData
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
  () => props.player,
  (p) => {
    if (p) dialogLocalHp.value = p.metadata?.hp_current ?? p.metadata?.hp_max ?? 0
  },
  { immediate: true },
)

const dialogHpPercent = computed(() => {
  const max = props.player?.metadata?.hp_max
  if (!max) return 0
  return Math.max(0, Math.min(100, Math.round((dialogLocalHp.value / max) * 100)))
})
const dialogHpColor = computed(() =>
  dialogHpPercent.value > 60 ? 'success' : dialogHpPercent.value > 25 ? 'warning' : 'error',
)

function dialogAdjustHp(delta: number) {
  const max = props.player?.metadata?.hp_max ?? 999
  dialogLocalHp.value = Math.max(0, Math.min(max, dialogLocalHp.value + delta))
  dialogSubmitHp()
}

function dialogOpenHpEdit() {
  dialogHpEditMode.value = true
  nextTick(() => dialogHpInputRef.value?.focus())
}

function dialogOnHpBlur() {
  const max = props.player?.metadata?.hp_max ?? 999
  dialogLocalHp.value = Math.max(0, Math.min(max, dialogLocalHp.value || 0))
  dialogHpEditMode.value = false
  dialogSubmitHp()
}

async function dialogSubmitHp() {
  if (!props.player) return
  try {
    await $fetch(`/api/players/${props.player.id}`, {
      method: 'PATCH',
      body: { metadata: { ...props.player.metadata, hp_current: dialogLocalHp.value } },
    })
  }
  catch { /* silent */ }
}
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
