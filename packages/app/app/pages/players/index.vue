<template>
  <v-container>
    <UiPageHeader :title="$t('players.title')" :subtitle="$t('players.subtitle')">
      <template #actions>
        <v-btn color="primary" prepend-icon="mdi-plus" size="large" @click="openCreateDialog">
          {{ $t('players.create') }}
        </v-btn>
      </template>
    </UiPageHeader>

    <!-- Search Bar -->
    <div class="d-flex align-center ga-3 mb-4">
      <v-text-field
        v-model="searchQuery"
        :placeholder="$t('common.search')"
        prepend-inner-icon="mdi-magnify"
        variant="outlined"
        clearable
        hide-details
      />
      <v-btn
        :icon="entitiesStore.showArchived ? 'mdi-archive-check' : 'mdi-archive-off'"
        :color="entitiesStore.showArchived ? 'warning' : undefined"
        variant="text"
        @click="entitiesStore.toggleShowArchived()"
      >
        <v-icon>{{ entitiesStore.showArchived ? 'mdi-archive-check' : 'mdi-archive-off' }}</v-icon>
        <v-tooltip activator="parent" location="bottom">
          {{ $t('common.showArchived') }}
        </v-tooltip>
      </v-btn>
    </div>

    <!-- Folders row -->
    <SharedFolderRow
      v-if="activeCampaignIdNumber && !openedFolder && !searchQuery"
      :campaign-id="activeCampaignIdNumber"
      entity-type="player"
      @open="onFolderOpen"
      @folder-deleted="onFolderDeleted"
      @drop-entity="onDropIntoFolder"
    />

    <!-- Folder-open view -->
    <SharedFolderOpenView v-if="openedFolder" :folder="openedFolder" @close="closeFolder">
      <template #contents>
        <v-row v-if="playersInOpenFolder.length > 0">
          <v-col v-for="player in playersInOpenFolder" :key="player.id" cols="12" md="6" lg="4">
            <div draggable="true" @dragstart="e => { e.dataTransfer?.setData('entity-id', String(player.id)); e.dataTransfer?.setData('entity-type', 'player') }">
              <PlayerCard :player="player" :is-highlighted="false" @view="viewPlayer" @edit="editPlayer" @download="handleDownload" @archive="archiveEntity" @delete="confirmDelete" @open-tab="openPlayerTab" />
            </div>
          </v-col>
        </v-row>
        <div v-else class="text-center text-medium-emphasis py-6">{{ $t('folders.empty') }}</div>
      </template>
      <template #pool>
        <div
          class="folder-pool-dropzone"
          :class="{ 'folder-pool-dropzone--active': poolDragOver }"
          @dragover.prevent="poolDragOver = true"
          @dragleave="poolDragOver = false"
          @drop.prevent="onDropOutOfFolder"
        >
          <div v-if="playersAvailableForFolder.length === 0 && !poolDragOver" class="text-center text-medium-emphasis py-4">{{ $t('folders.emptyPool') }}</div>
          <v-row v-else>
            <v-col v-for="player in playersAvailableForFolder" :key="player.id" cols="12" sm="6" md="4">
              <div class="d-flex align-center ga-2 pa-2 rounded" style="background: var(--dm-bg-elevated);"
                draggable="true" @dragstart="e => { e.dataTransfer?.setData('entity-id', String(player.id)); e.dataTransfer?.setData('entity-type', 'player') }">
                <v-avatar size="28" :image="player.image_url ? `/uploads/${player.image_url}` : undefined"><v-icon v-if="!player.image_url" size="16">mdi-account-star</v-icon></v-avatar>
                <span class="text-body-2 flex-grow-1 text-truncate">{{ player.name }}</span>
                <v-btn icon="mdi-folder-arrow-right-outline" size="small" variant="text" color="primary" :title="$t('folders.moveHere')" @click="moveIntoOpenFolder(player)" />
              </div>
            </v-col>
          </v-row>
        </div>
      </template>
    </SharedFolderOpenView>

    <!-- Loading Skeleton -->
    <v-row v-if="loading">
      <v-col v-for="i in 6" :key="i" cols="12" md="6" lg="4">
        <v-skeleton-loader type="card" />
      </v-col>
    </v-row>

    <!-- Player Cards with Search Overlay -->
    <div v-else-if="!openedFolder && filteredPlayers.length > 0" class="position-relative">
      <!-- Search Loading Overlay -->
      <v-overlay
        :model-value="searching"
        contained
        persistent
        class="align-center justify-center"
        scrim="surface"
        opacity="0.8"
      >
        <div class="text-center">
          <v-progress-circular indeterminate size="64" color="primary" class="mb-4" />
          <div class="text-headline-small">
            {{ $t('common.searching') }}
          </div>
        </div>
      </v-overlay>

      <!-- Player Cards with drag-to-reorder (disabled during search) -->
      <draggable
        v-model="displayedPlayers"
        item-key="id"
        tag="div"
        v-bind="{ class: 'v-row' }"
        :animation="200"
        ghost-class="entity-drag-ghost"
        chosen-class="entity-drag-chosen"
        :disabled="!!(searchQuery && searchQuery.trim())"
        @end="onPlayerDragEnd"
      >
        <template #item="{ element: player }">
          <v-col
            cols="12"
            md="6"
            lg="4"
            @dragstart="e => { e.dataTransfer?.setData('entity-id', String(player.id)); e.dataTransfer?.setData('entity-type', 'player') }"
          >
            <PlayerCard
              :player="player"
              :is-highlighted="highlightedId === player.id"
              @view="viewPlayer"
              @edit="editPlayer"
              @download="handleDownload"
              @archive="archiveEntity"
              @delete="confirmDelete"
              @open-tab="openPlayerTab"
            />
          </v-col>
        </template>
      </draggable>
    </div>

    <!-- Empty State -->
    <div v-else-if="!openedFolder">
      <ClientOnly>
        <v-empty-state
          icon="mdi-account-star-outline"
          :title="$t('players.empty')"
          :text="$t('players.emptyText')"
        >
          <template #actions>
            <v-btn color="primary" prepend-icon="mdi-plus" @click="openCreateDialog">
              {{ $t('players.create') }}
            </v-btn>
          </template>
        </v-empty-state>
      </ClientOnly>
    </div>

    <!-- View Dialog -->
    <PlayerViewDialog
      :show="showViewDialog"
      :player="viewingPlayer"
      @update:show="handleViewDialogClose"
      @edit="handleEditFromView"
    />

    <!-- Self-contained Edit Dialog -->
    <PlayerEditDialog
      :show="showEditDialog"
      :player-id="editingPlayerId"
      :initial-tab="editDialogInitialTab"
      @update:show="handleDialogClose"
      @saved="handlePlayerSaved"
      @created="handlePlayerCreated"
    />

    <!-- Delete Confirmation -->
    <UiDeleteConfirmDialog
      v-model="showDeleteDialog"
      :title="$t('players.deleteTitle')"
      :message="$t('players.deleteConfirm', { name: deletingPlayer?.name })"
      :loading="deleting"
      @confirm="deletePlayer"
      @cancel="showDeleteDialog = false"
    />

  </v-container>
</template>

<script setup lang="ts">
import type { Player } from '../../../types/player'
import PlayerEditDialog from '~/components/players/PlayerEditDialog.vue'
import PlayerViewDialog from '~/components/players/PlayerViewDialog.vue'
import PlayerCard from '~/components/players/PlayerCard.vue'
import SharedFolderRow from '~/components/shared/FolderRow.vue'
import SharedFolderOpenView from '~/components/shared/FolderOpenView.vue'
import { useImageDownload } from '~/composables/useImageDownload'
import draggable from 'vuedraggable'

const route = useRoute()
const campaignStore = useCampaignStore()
const entitiesStore = useEntitiesStore()
const snackbarStore = useSnackbarStore()
const foldersStore = useFoldersStore()
const { downloadImage } = useImageDownload()
const { loadAllCountsForCampaign, loadPlayerCountsBatch, reloadPlayerCounts } = usePlayerCounts()

const activeCampaignId = computed(() => campaignStore.activeCampaignId)
const activeCampaignIdNumber = computed(() => campaignStore.activeCampaignIdNumber)

// Highlight from route query (for global search navigation)
const highlightedId = ref<number | null>(null)

// State
const searchQuery = ref('')
const searchResults = ref<Player[]>([])
const searching = ref(false)
let searchTimeout: ReturnType<typeof setTimeout> | null = null
const showViewDialog = ref(false)
const showEditDialog = ref(false)
const showDeleteDialog = ref(false)
const deleting = ref(false)
const viewingPlayer = ref<Player | null>(null)
const editingPlayerId = ref<number | null>(null)
const editDialogInitialTab = ref<string | undefined>(undefined)
const deletingPlayer = ref<Player | null>(null)

// Folder state
const openedFolderId = ref<number | null>(null)
const poolDragOver = ref(false)
const openedFolder = computed(() => {
  if (openedFolderId.value === null || !activeCampaignIdNumber.value) return null
  return foldersStore.folders(activeCampaignIdNumber.value, 'player').find(f => f.id === openedFolderId.value) ?? null
})

// Computed
const loading = computed(() => entitiesStore.playersLoading)
const players = computed(() => entitiesStore.activePlayers)
const playersInOpenFolder = computed(() => {
  if (openedFolderId.value === null) return []
  return (players.value ?? []).filter(p => p.folder_id === openedFolderId.value).sort((a, b) => a.name.localeCompare(b.name))
})
const playersAvailableForFolder = computed(() => {
  return (players.value ?? []).filter(p => !p.folder_id).sort((a, b) => a.name.localeCompare(b.name))
})

const filteredPlayers = computed(() => {
  // If searching, use search results from API (keep relevance order from FTS5)
  if (searchQuery.value && searchQuery.value.trim().length > 0) {
    return entitiesStore.withoutArchived(searchResults.value)
  }
  // Otherwise return cached players not in a folder, sorted alphabetically
  return [...(players.value || [])].filter(p => !p.folder_id).sort((a, b) => a.name.localeCompare(b.name))
})

// Drag-to-reorder
const { applyOrder: applyPlayerOrder, saveOrder: savePlayerOrder } = useEntityOrder(activeCampaignIdNumber, 'player')
const displayedPlayers = ref<Player[]>([])
watch(filteredPlayers, (list) => {
  displayedPlayers.value = searchQuery.value?.trim() ? [...list] : applyPlayerOrder(list)
}, { immediate: true })
function onPlayerDragEnd() {
  savePlayerOrder(displayedPlayers.value.map(p => p.id))
}

// Watch search query with debounce - API-based search for cross-entity support
watch(searchQuery, async (query) => {
  if (searchTimeout) clearTimeout(searchTimeout)

  if (!query || query.trim().length === 0) {
    searchResults.value = []
    searching.value = false
    return
  }

  searching.value = true

  searchTimeout = setTimeout(async () => {
    try {
      const results = await $fetch<Player[]>('/api/players', {
        query: {
          campaignId: activeCampaignId.value,
          search: query.trim(),
        },
      })
      searchResults.value = results

      // Load counts for search results using the shared composable
      loadPlayerCountsBatch(results)
    }
    catch (error) {
      console.error('Player search failed:', error)
      searchResults.value = []
    }
    finally {
      searching.value = false
    }
  }, 300)
})

// Load data
onMounted(async () => {
  if (activeCampaignId.value) {
    await Promise.all([
      entitiesStore.fetchPlayers(activeCampaignId.value),
      activeCampaignIdNumber.value ? foldersStore.load(activeCampaignIdNumber.value, 'player') : Promise.resolve(),
    ])
    // Load counts for all players using batch endpoint - 1 request instead of N
    if (players.value.length > 0) {
      await loadAllCountsForCampaign(activeCampaignId.value)
    }
  }
})

// Folder handlers
function onFolderOpen(folder: { id: number }) { openedFolderId.value = folder.id }
function closeFolder() { openedFolderId.value = null }
async function moveIntoOpenFolder(player: Player) {
  if (openedFolderId.value === null || !activeCampaignIdNumber.value) return
  const target = openedFolderId.value
  try {
    await foldersStore.moveEntity(activeCampaignIdNumber.value, 'player', player.id, player.folder_id ?? null, target)
    entitiesStore.setFolderForEntity('players', player.id, target)
    snackbarStore.success($t('folders.movedIn', { name: player.name, folder: openedFolder.value?.name ?? '' }))
  }
  catch { snackbarStore.error($t('folders.moveError')) }
}
async function onDropIntoFolder(folderId: number, entityId: number) {
  if (!activeCampaignIdNumber.value) return
  const player = entitiesStore.players.find(p => p.id === entityId)
  if (!player) return
  try {
    await foldersStore.moveEntity(activeCampaignIdNumber.value, 'player', entityId, player.folder_id ?? null, folderId)
    entitiesStore.setFolderForEntity('players', entityId, folderId)
    snackbarStore.success($t('folders.movedIn', { name: player.name, folder: foldersStore.folders(activeCampaignIdNumber.value, 'player').find(f => f.id === folderId)?.name ?? '' }))
  }
  catch { snackbarStore.error($t('folders.moveError')) }
}
async function onDropOutOfFolder(event: DragEvent) {
  poolDragOver.value = false
  if (!activeCampaignIdNumber.value || openedFolderId.value === null) return
  const rawId = event.dataTransfer?.getData('entity-id')
  if (!rawId) return
  const entityId = parseInt(rawId, 10)
  if (!Number.isFinite(entityId)) return
  const player = entitiesStore.players.find(p => p.id === entityId)
  if (!player || player.folder_id !== openedFolderId.value) return
  try {
    await foldersStore.moveEntity(activeCampaignIdNumber.value, 'player', entityId, openedFolderId.value, null)
    entitiesStore.setFolderForEntity('players', entityId, null)
    snackbarStore.success($t('folders.movedOut', { name: player.name }))
  }
  catch { snackbarStore.error($t('folders.moveError')) }
}
function onFolderDeleted(folderId: number) {
  entitiesStore.clearFolderForEntities('players', folderId)
}

// Methods
function openCreateDialog() {
  editingPlayerId.value = null
  editDialogInitialTab.value = undefined
  showEditDialog.value = true
}

function viewPlayer(player: Player) {
  viewingPlayer.value = player
  showViewDialog.value = true
}

function editPlayer(player: Player) {
  editingPlayerId.value = player.id
  editDialogInitialTab.value = undefined
  showEditDialog.value = true
}

function openPlayerTab(player: Player, tab: string) {
  editingPlayerId.value = player.id
  editDialogInitialTab.value = tab
  showEditDialog.value = true
}

function handleViewDialogClose(value: boolean) {
  showViewDialog.value = value
  if (!value) {
    viewingPlayer.value = null
  }
}

function handleEditFromView(player: Player) {
  showViewDialog.value = false
  viewingPlayer.value = null
  editingPlayerId.value = player.id
  showEditDialog.value = true
}

function handleDialogClose(value: boolean) {
  showEditDialog.value = value
  if (!value) {
    editingPlayerId.value = null
    editDialogInitialTab.value = undefined
  }
}

async function handlePlayerSaved(player: Player) {
  // Force reload counts for this player (ignores cache)
  await reloadPlayerCounts(player)
}

async function handlePlayerCreated(player: Player) {
  // Load counts for the new player
  await reloadPlayerCounts(player)

  // Highlight and scroll to the newly created player
  highlightedId.value = player.id
  await nextTick()
  setTimeout(() => {
    const element = document.getElementById(`player-${player.id}`)
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
    // Clear highlight after a few seconds
    setTimeout(() => {
      highlightedId.value = null
    }, 3000)
  }, 100)
}

async function archiveEntity(entity: Player) {
  try {
    const archive = !entity.archived_at
    await entitiesStore.archiveEntity(entity.id, archive)
    snackbarStore.success($t(archive ? 'common.archiveSuccess' : 'common.unarchiveSuccess'))
  }
  catch (error) {
    console.error('Failed to archive entity:', error)
    snackbarStore.error($t('common.archiveError'))
  }
}

function confirmDelete(player: Player) {
  deletingPlayer.value = player
  showDeleteDialog.value = true
}

async function deletePlayer() {
  if (!deletingPlayer.value) return

  deleting.value = true
  try {
    await entitiesStore.deletePlayer(deletingPlayer.value.id)
    showDeleteDialog.value = false
    deletingPlayer.value = null
  }
  catch (error) {
    console.error('Failed to delete player:', error)
  }
  finally {
    deleting.value = false
  }
}

function handleDownload(player: Player) {
  if (player.image_url) {
    downloadImage(`/uploads/${player.image_url}`, player.name)
  }
}

// Handle highlight from route query (global search navigation)
watch(
  () => route.query,
  async (query) => {
    if (query.highlight) {
      highlightedId.value = Number(query.highlight)

      // Set search query if provided
      if (query.search) {
        searchQuery.value = String(query.search)
      }

      // Scroll to highlighted player after data loads
      await nextTick()
      setTimeout(() => {
        const element = document.getElementById(`player-${highlightedId.value}`)
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'center' })
        }
      }, 100)

      // Clear highlight after animation
      setTimeout(() => {
        highlightedId.value = null
      }, 3000)
    }
  },
  { immediate: true },
)

// Clear highlight when user types in search
watch(searchQuery, (newVal, oldVal) => {
  if (newVal !== oldVal && highlightedId.value) {
    highlightedId.value = null
  }
})
</script>

<style scoped>
/* Floating Action Button */
.fab-create {
  position: fixed;
  bottom: 24px;
  right: 24px;
  z-index: 100;
}
.folder-pool-dropzone {
  min-height: 60px;
  border-radius: 8px;
  transition: background 0.15s, border-color 0.15s;
  position: relative;
}
.folder-pool-dropzone--active {
  background: rgba(var(--v-theme-primary), 0.08);
  outline: 2px dashed rgba(var(--v-theme-primary), 0.6);
  outline-offset: -2px;
}
</style>
