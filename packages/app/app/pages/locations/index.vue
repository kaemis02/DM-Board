<template>
  <v-container>
    <UiPageHeader :title="$t('locations.title')" :subtitle="$t('locations.subtitle')">
      <template #actions>
        <v-btn
          color="primary"
          prepend-icon="mdi-plus"
          size="large"
          @click="showCreateDialog = true"
        >
          {{ $t('locations.create') }}
        </v-btn>
      </template>
    </UiPageHeader>

    <!-- Search Bar - Non-reactive for smooth typing -->
    <div class="d-flex align-center ga-3 mb-4">
      <v-text-field
        :model-value="inputValue"
        :placeholder="$t('common.search')"
        prepend-inner-icon="mdi-magnify"
        variant="outlined"
        clearable
        hide-details
        @update:model-value="handleSearchInput"
        @click:clear="handleSearchClear"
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

    <!-- Folders row (hidden while a folder is open or searching) -->
    <SharedFolderRow
      v-if="activeCampaignIdNumber && !openedFolder && !searchQuery"
      :campaign-id="activeCampaignIdNumber"
      entity-type="location"
      @open="onFolderOpen"
      @folder-deleted="onFolderDeleted"
      @drop-entity="onDropIntoFolder"
    />

    <!-- Folder-open view: contents above + pool below -->
    <SharedFolderOpenView
      v-if="openedFolder"
      :folder="openedFolder"
      @close="closeFolder"
    >
      <template #contents>
        <v-row v-if="locationsInOpenFolder.length > 0">
          <v-col v-for="loc in locationsInOpenFolder" :key="loc.id" cols="12" sm="6" md="4" lg="3">
            <div
              class="location-hero-card"
              draggable="true"
              @dragstart="e => { e.dataTransfer?.setData('entity-id', String(loc.id)); e.dataTransfer?.setData('entity-type', 'location') }"
              @click="viewLocation(loc)"
            >
              <v-img v-if="loc.image_url" :src="`/uploads/${loc.image_url}`" cover class="location-hero-bg" />
              <div v-else class="location-hero-placeholder">
                <v-icon size="40" color="rgba(255,255,255,0.3)">{{ getNodeIcon(loc) }}</v-icon>
              </div>
              <div class="location-hero-gradient" />
              <div class="location-hero-info">
                <div class="location-hero-name">{{ loc.name }}</div>
              </div>
              <div class="location-hero-actions">
                <v-btn icon="mdi-pencil" size="x-small" variant="tonal" @click.stop="editLocation(loc)" />
                <v-btn icon="mdi-folder-arrow-left-outline" size="x-small" variant="text" color="primary" :title="$t('folders.moveOut')" @click.stop="onDropOutOfFolder({ dataTransfer: { getData: () => String(loc.id) } } as unknown as DragEvent)" />
              </div>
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
          <div v-if="locationsAvailableForFolder.length === 0 && !poolDragOver" class="text-center text-medium-emphasis py-4">
            {{ $t('folders.emptyPool') }}
          </div>
          <v-row v-else>
            <v-col v-for="loc in locationsAvailableForFolder" :key="loc.id" cols="12" sm="6" md="4">
              <div class="d-flex align-center ga-2 pa-2 rounded" style="background: var(--dm-bg-elevated);"
                draggable="true"
                @dragstart="e => { e.dataTransfer?.setData('entity-id', String(loc.id)); e.dataTransfer?.setData('entity-type', 'location') }"
              >
                <v-icon size="16" color="secondary">{{ getNodeIcon(loc) }}</v-icon>
                <span class="text-body-2 flex-grow-1 text-truncate">{{ loc.name }}</span>
                <v-btn icon="mdi-folder-arrow-right-outline" size="small" variant="text" color="primary" :title="$t('folders.moveHere')" @click="moveIntoOpenFolder(loc)" />
              </div>
            </v-col>
          </v-row>
        </div>
      </template>
    </SharedFolderOpenView>

    <v-row v-if="pending">
      <v-col v-for="i in 6" :key="i" cols="12" md="6" lg="4">
        <v-skeleton-loader type="card" />
      </v-col>
    </v-row>

    <!-- Search Loading Indicator (shown immediately when typing starts) -->
    <div v-else-if="!openedFolder && searching && filteredLocations.length === 0" class="text-center py-16">
      <v-progress-circular indeterminate size="64" color="primary" class="mb-4" />
      <div class="text-headline-small">
        {{ $t('common.searching') }}
      </div>
    </div>

    <!-- Hero Card Grid -->
    <div v-else-if="!openedFolder && filteredLocations && filteredLocations.length > 0" class="position-relative">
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
          <div class="text-headline-small">{{ $t('common.searching') }}</div>
        </div>
      </v-overlay>

      <draggable
        v-model="displayedLocations"
        item-key="id"
        tag="div"
        v-bind="{ class: 'v-row' }"
        :animation="200"
        ghost-class="entity-drag-ghost"
        chosen-class="entity-drag-chosen"
        :disabled="!!(searchQuery && searchQuery.trim())"
        @end="onLocationDragEnd"
      >
        <template #item="{ element: location }">
        <v-col
          :id="`location-${location.id}`"
          :key="`${location.id}-${animationKey}`"
          cols="12"
          sm="6"
          md="4"
          lg="3"
        >
          <div
            class="location-hero-card"
            :class="{ 'location-hero-highlighted': highlightedId === location.id, 'location-hero-archived': !!location.archived_at }"
            draggable="true"
            @dragstart="e => { e.dataTransfer?.setData('entity-id', String(location.id)); e.dataTransfer?.setData('entity-type', 'location') }"
            @click="viewLocation(location)"
            @contextmenu.prevent="openQuickLinkMenu($event, location)"
          >
            <!-- Background: image or placeholder gradient -->
            <v-img
              v-if="location.image_url"
              :src="`/uploads/${location.image_url}`"
              cover
              class="location-hero-bg"
            />
            <div v-else class="location-hero-placeholder">
              <v-icon size="40" color="rgba(255,255,255,0.3)">{{ getNodeIcon(location) }}</v-icon>
            </div>

            <!-- Gradient overlay -->
            <div class="location-hero-gradient" />

            <!-- Bottom: name + type -->
            <div class="location-hero-info">
              <div class="location-hero-name">{{ location.name }}</div>
              <div class="d-flex align-center ga-1 mt-1 flex-wrap">
                <v-chip v-if="location.metadata?.type" size="x-small" color="primary" variant="flat" class="location-hero-type-chip">
                  {{ $t(`locations.types.${location.metadata.type}`, location.metadata.type) }}
                </v-chip>
                <v-chip v-if="location.archived_at" size="x-small" color="warning" variant="flat">
                  {{ $t('common.archived') }}
                </v-chip>
              </div>
            </div>

            <!-- Hover actions: top right -->
            <div class="location-hero-actions">
              <v-btn
                icon="mdi-pencil"
                size="x-small"
                variant="tonal"
                @click.stop="editLocation(location)"
              >
                <v-icon>mdi-pencil</v-icon>
                <v-tooltip activator="parent">{{ $t('common.edit') }}</v-tooltip>
              </v-btn>
              <v-btn
                :icon="location.archived_at ? 'mdi-package-up' : 'mdi-archive-arrow-down'"
                size="x-small"
                variant="tonal"
                :color="location.archived_at ? 'success' : 'warning'"
                @click.stop="archiveLocation(location)"
              >
                <v-icon>{{ location.archived_at ? 'mdi-package-up' : 'mdi-archive-arrow-down' }}</v-icon>
                <v-tooltip activator="parent">{{ location.archived_at ? $t('common.unarchive') : $t('common.archive') }}</v-tooltip>
              </v-btn>
              <v-btn
                icon="mdi-delete"
                size="x-small"
                variant="tonal"
                color="error"
                @click.stop="deleteLocation(location)"
              >
                <v-icon>mdi-delete</v-icon>
                <v-tooltip activator="parent">{{ $t('common.delete') }}</v-tooltip>
              </v-btn>
            </div>
          </div>
        </v-col>
        </template>
      </draggable>
    </div>

    <ClientOnly v-else-if="!openedFolder">
      <v-empty-state
        icon="mdi-map-marker-multiple"
        :title="$t('locations.empty')"
        :text="$t('locations.emptyText')"
      >
        <template #actions>
          <v-btn color="primary" prepend-icon="mdi-plus" @click="showCreateDialog = true">
            {{ $t('locations.create') }}
          </v-btn>
        </template>
      </v-empty-state>
      <template #fallback>
        <v-container class="text-center py-16">
          <v-icon icon="mdi-map-marker-multiple" size="64" color="grey" class="mb-4" />
          <h2 class="text-headline-medium mb-2">{{ $t('locations.empty') }}</h2>
          <p class="text-body-large text-medium-emphasis mb-4">{{ $t('locations.emptyText') }}</p>
          <v-btn color="primary" prepend-icon="mdi-plus" @click="showCreateDialog = true">
            {{ $t('locations.create') }}
          </v-btn>
        </v-container>
      </template>
    </ClientOnly>

    <!-- View Dialog -->
    <ClientOnly>
      <LocationViewDialog
        v-model="showViewDialog"
        :location="viewingLocation"
        @edit="editLocationAndCloseView"
        @preview-image="(img: { image_url: string }) => openImagePreview(`/uploads/${img.image_url}`, viewingLocation?.name ?? '')"
      />
    </ClientOnly>

    <!-- Create/Edit Dialog - Now self-contained! -->
    <ClientOnly>
      <LocationEditDialog
        :show="showCreateDialog"
        :location-id="editingLocationId"
        @update:show="handleDialogClose"
        @saved="handleLocationSaved"
        @created="handleLocationCreated"
      />
    </ClientOnly>

    <!-- Delete Confirmation -->
    <UiDeleteConfirmDialog
      v-model="showDeleteDialog"
      :title="$t('locations.deleteTitle')"
      :message="$t('locations.deleteConfirm', { name: deletingLocation?.name })"
      :loading="deleting"
      @confirm="confirmDelete"
      @cancel="showDeleteDialog = false"
    />

    <!-- Image Preview Dialog -->
    <ImagePreviewDialog
      v-model="showImagePreview"
      :image-url="previewImageUrl"
      :title="previewImageTitle"
      :download-file-name="previewImageTitle"
    />

    <!-- Quick Link Context Menu -->
    <QuickLinkContextMenu
      v-model="quickLinkState.showContextMenu"
      :position="quickLinkState.position"
      :source-entity="quickLinkState.sourceEntity"
      source-type="Location"
      @select="handleQuickLinkSelect"
    />

    <!-- Quick Link Entity Select Dialog -->
    <QuickLinkEntitySelectDialog
      v-model="quickLinkState.showEntitySelectDialog"
      :source-entity="quickLinkState.sourceEntity"
      source-type="Location"
      :target-type="quickLinkState.targetType"
      :relation-type="quickLinkState.relationType"
      @linked="handleLinked"
    />

  </v-container>
</template>

<script setup lang="ts">
import draggable from 'vuedraggable'
import LocationEditDialog from '~/components/locations/LocationEditDialog.vue'
import LocationViewDialog from '~/components/locations/LocationViewDialog.vue'
import ImagePreviewDialog from '~/components/shared/ImagePreviewDialog.vue'
import QuickLinkContextMenu from '~/components/shared/QuickLinkContextMenu.vue'
import QuickLinkEntitySelectDialog from '~/components/shared/QuickLinkEntitySelectDialog.vue'
import SharedFolderRow from '~/components/shared/FolderRow.vue'
import SharedFolderOpenView from '~/components/shared/FolderOpenView.vue'

interface Location {
  id: number
  name: string
  description: string | null
  image_url?: string | null
  parent_entity_id?: number | null
  folder_id?: number | null
  metadata: {
    type?: string
    region?: string
    notes?: string
  } | null
  created_at: string
  updated_at: string
  archived_at?: string | null
}

// Debounced FTS5 + Levenshtein Search with AbortController (must be declared early for template)
// IMPORTANT: inputValue is non-reactive for smooth typing, searchQuery is reactive for logic
let inputValue = '' // Non-reactive - used by input field
const searchQuery = ref('') // Reactive - used by computeds
const searchResults = ref<Location[]>([])
const searching = ref(false)
const isInSearchMode = ref(false) // Cache the search mode to avoid rebuilding tree on every keystroke

// Non-reactive search input handlers for smooth typing
let inputTimeout: ReturnType<typeof setTimeout> | null = null
function handleSearchInput(value: string) {
  // Update non-reactive input value immediately (smooth typing)
  inputValue = value

  // Show loading immediately when user starts typing
  if (value && value.trim().length > 0) {
    searching.value = true
    isInSearchMode.value = true
  }
  else {
    searching.value = false
    isInSearchMode.value = false
  }

  // Debounce updating the reactive searchQuery (triggers search)
  if (inputTimeout) clearTimeout(inputTimeout)
  inputTimeout = setTimeout(() => {
    searchQuery.value = value
  }, 50) // Very short delay - just enough to keep typing smooth
}

function handleSearchClear() {
  inputValue = ''
  searchQuery.value = ''
  if (inputTimeout) clearTimeout(inputTimeout)
}

// View Dialog
const showViewDialog = ref(false)
const viewingLocation = ref<Location | null>(null)
const { locale } = useI18n()
const router = useRouter()
const route = useRoute()
const entitiesStore = useEntitiesStore()
const snackbarStore = useSnackbarStore()
const campaignStore = useCampaignStore()
const foldersStore = useFoldersStore()
const { getLocationTypeIcon } = useEntityIcons()

// Get active campaign from campaign store
const activeCampaignId = computed(() => campaignStore.activeCampaignId)

// Folder open/close state (computed depends on activeCampaignIdNumber defined below)
const openedFolderId = ref<number | null>(null)
const poolDragOver = ref(false)

// Highlighted location (from global search or after save)
const highlightedId = ref<number | null>(null)
const isFromGlobalSearch = ref(false)
const animationKey = ref(0) // Unique key to prevent re-triggering animation on re-render

// Initialize from query params (global search)
function initializeFromQuery() {
  const highlightParam = route.query.highlight
  const searchParam = route.query.search

  if (highlightParam && searchParam) {
    highlightedId.value = Number(highlightParam)
    const searchText = String(searchParam)
    searchQuery.value = searchText
    inputValue = searchText // Also update the non-reactive input value!
    isInSearchMode.value = true // Activate search mode
    isFromGlobalSearch.value = true
    // Note: animationKey will be incremented AFTER search completes (see watch below)

    // Scroll to highlighted location after a short delay
    nextTick(() => {
      setTimeout(() => {
        const element = document.getElementById(`location-${highlightedId.value}`)
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'center' })
        }
      }, 500) // Longer delay to wait for search to complete
    })

    // Clear highlight after animation completes (2s = 2 blinks)
    setTimeout(() => {
      highlightedId.value = null
    }, 3000) // Longer timeout because we wait for search
  }
}

onMounted(async () => {
  // Load all data in parallel for better performance
  await Promise.all([
    entitiesStore.fetchLocations(activeCampaignId.value!),
    entitiesStore.fetchNPCs(activeCampaignId.value!),
    entitiesStore.fetchLore(activeCampaignId.value!),
    entitiesStore.fetchItems(activeCampaignId.value!),
    entitiesStore.fetchPlayers(activeCampaignId.value!),
    activeCampaignIdNumber.value ? foldersStore.load(activeCampaignIdNumber.value, 'location') : Promise.resolve(),
  ])

  // Initialize from query params
  initializeFromQuery()
})

// Watch for route changes (same-page navigation)
watch(
  () => route.query,
  () => {
    highlightedId.value = null
    isFromGlobalSearch.value = false
    // Re-initialize from new query
    initializeFromQuery()
  },
  { deep: true },
)

// Clear highlight when user manually searches
watch(searchQuery, () => {
  if (!isFromGlobalSearch.value) {
    // Manual search by user, clear highlight
    highlightedId.value = null
    // Remove query params from URL
    if (route.query.highlight || route.query.search) {
      router.replace({ query: {} })
    }
  }
  // Note: isFromGlobalSearch is reset in the searchResults watch after animation triggers
})

// Use store data
const locations = computed(() => entitiesStore.activeLocations)
const pending = computed(() => entitiesStore.locationsLoading)

// Debounce search with abort controller
let searchTimeout: ReturnType<typeof setTimeout> | null = null
let abortController: AbortController | null = null

// Search execution function
async function executeSearch(query: string) {
  if (!activeCampaignId.value!) return

  // Abort previous search if still running
  if (abortController) {
    abortController.abort()
  }

  // Create new abort controller for this search
  abortController = new AbortController()

  searching.value = true
  try {
    const results = await $fetch<Location[]>('/api/locations', {
      query: {
        campaignId: activeCampaignId.value,
        search: query.trim(),
      },
      headers: {
        'Accept-Language': locale.value, // Send current locale to backend
      },
      signal: abortController.signal, // Pass abort signal to fetch
    })
    searchResults.value = results
  }
  catch (error: unknown) {
    // Ignore abort errors (expected when user types fast)
    if (error && typeof error === 'object' && 'name' in error && error.name === 'AbortError') {
      return
    }
    console.error('Search failed:', error)
    searchResults.value = []
  }
  finally {
    searching.value = false
    abortController = null
  }
}

// Watch search query with debounce
watch(searchQuery, async (query) => {
  // Clear previous timeout
  if (searchTimeout) {
    clearTimeout(searchTimeout)
  }

  // Abort any running search immediately
  if (abortController) {
    abortController.abort()
    abortController = null
  }

  // If empty, show all locations from store
  if (!query || query.trim().length === 0) {
    searchResults.value = []
    searching.value = false
    isInSearchMode.value = false // Exit search mode
    return
  }

  // Show loading state immediately (user sees overlay during debounce)
  searching.value = true
  isInSearchMode.value = true // Enter search mode

  // Debounce search by 300ms
  searchTimeout = setTimeout(() => executeSearch(query), 300)
})

// Show search results OR cached locations
const filteredLocations = computed(() => {
  // If user is actively searching, show search results (keep relevance order from FTS5)
  if (searchQuery.value && searchQuery.value.trim().length > 0) {
    return entitiesStore.withoutArchived(searchResults.value)
  }

  // Otherwise show cached locations not in a folder, sorted alphabetically
  return [...(locations.value || [])].filter(l => !l.folder_id).sort((a, b) => a.name.localeCompare(b.name))
})

const activeCampaignIdNumber = computed(() => campaignStore.activeCampaignIdNumber)

// Folder computeds (need activeCampaignIdNumber)
const openedFolder = computed(() => {
  if (openedFolderId.value === null || !activeCampaignIdNumber.value) return null
  return foldersStore.folders(activeCampaignIdNumber.value, 'location')
    .find(f => f.id === openedFolderId.value) ?? null
})
const locationsInOpenFolder = computed(() => {
  if (openedFolderId.value === null) return []
  return (locations.value ?? [])
    .filter(l => l.folder_id === openedFolderId.value)
    .sort((a, b) => a.name.localeCompare(b.name))
})
const locationsAvailableForFolder = computed(() => {
  return (locations.value ?? []).filter(l => !l.folder_id).sort((a, b) => a.name.localeCompare(b.name))
})

const { applyOrder: applyLocationOrder, saveOrder: saveLocationOrder } = useEntityOrder(activeCampaignIdNumber, 'location')
const displayedLocations = ref<Location[]>([])
watch(filteredLocations, (list) => {
  displayedLocations.value = searchQuery.value?.trim() ? [...list] : applyLocationOrder(list)
}, { immediate: true })
function onLocationDragEnd() {
  saveLocationOrder(displayedLocations.value.map(l => l.id))
}

// Trigger animation key when search completes from global search
watch(
  [isInSearchMode, searchResults],
  ([, results]) => {
    if (results.length > 0 && isFromGlobalSearch.value) {
      animationKey.value++
      isFromGlobalSearch.value = false
    }
  },
)

function getNodeIcon(item: { metadata?: { type?: string } | null }) {
  return getLocationTypeIcon(item.metadata?.type)
}

// Form state
const showCreateDialog = ref(false)
const showDeleteDialog = ref(false)
const editingLocationId = ref<number | null>(null)
const deletingLocation = ref<Location | null>(null)
const deleting = ref(false)

// Image preview state
const showImagePreview = ref(false)
const previewImageUrl = ref('')
const previewImageTitle = ref('')

function openImagePreview(imageUrl: string, title: string) {
  previewImageUrl.value = imageUrl
  previewImageTitle.value = title
  showImagePreview.value = true
}

function viewLocation(location: Location) {
  viewLocationDetails(location)
}

function viewLocationDetails(location: Location) {
  viewingLocation.value = location
  showViewDialog.value = true
}

// loadLocationItems removed - now loaded in viewLocation() via Promise.all()

function editLocation(location: Location) {
  editingLocationId.value = location.id
  showCreateDialog.value = true
}

function editLocationAndCloseView(location: Location) {
  editLocation(location)
  showViewDialog.value = false
}

async function archiveLocation(location: Location) {
  try {
    const archive = !location.archived_at
    await entitiesStore.archiveEntity(location.id, archive)
    snackbarStore.success($t(archive ? 'common.archiveSuccess' : 'common.unarchiveSuccess'))
  }
  catch (error) {
    console.error('Failed to archive entity:', error)
    snackbarStore.error($t('common.archiveError'))
  }
}

function deleteLocation(location: Location) {
  deletingLocation.value = location
  showDeleteDialog.value = true
}

// Handler for dialog close
function handleDialogClose(open: boolean) {
  showCreateDialog.value = open
  if (!open) {
    editingLocationId.value = null
  }
}

// Handler for location saved (updated)
function handleLocationSaved(location: Location) {
  // Store is already updated by LocationEditDialog
  // Just highlight and scroll to saved location
  highlightAfterSave(location.id)
}

// Handler for location created
function handleLocationCreated(location: Location) {
  // Store is already updated by LocationEditDialog
  // Just highlight and scroll to new location
  highlightAfterSave(location.id)
}

// Helper function to highlight and scroll to location after save
async function highlightAfterSave(locationId: number) {
  highlightedId.value = locationId
  animationKey.value++

  await nextTick()
  await nextTick()

  // Try multiple times to find the element (tree rendering can be slow)
  let attempts = 0
  const maxAttempts = 10
  const scrollInterval = setInterval(() => {
    attempts++
    const element = document.getElementById(`location-${locationId}`)

    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' })
      clearInterval(scrollInterval)
    }
    else if (attempts >= maxAttempts) {
      clearInterval(scrollInterval)
    }
  }, 200)

  // Clear highlight after animation completes
  setTimeout(() => {
    highlightedId.value = null
  }, 2500)
}

// ============================================================================
// Folder handlers
// ============================================================================
function onFolderOpen(folder: { id: number }) {
  openedFolderId.value = folder.id
}
function closeFolder() {
  openedFolderId.value = null
}
async function moveIntoOpenFolder(location: Location) {
  if (openedFolderId.value === null || !activeCampaignIdNumber.value) return
  const target = openedFolderId.value
  const folderName = openedFolder.value?.name ?? null
  try {
    await foldersStore.moveEntity(activeCampaignIdNumber.value, 'location', location.id, location.folder_id ?? null, target)
    onLocationMoved(location, target, folderName)
  }
  catch (e) { onLocationMoveError(e) }
}
async function onDropIntoFolder(folderId: number, entityId: number) {
  if (!activeCampaignIdNumber.value) return
  const location = entitiesStore.locations.find(l => l.id === entityId)
  if (!location) return
  const folder = foldersStore.folders(activeCampaignIdNumber.value, 'location').find(f => f.id === folderId)
  try {
    await foldersStore.moveEntity(activeCampaignIdNumber.value, 'location', entityId, location.folder_id ?? null, folderId)
    onLocationMoved(location, folderId, folder?.name ?? null)
  }
  catch { onLocationMoveError(null) }
}
async function onDropOutOfFolder(event: DragEvent) {
  poolDragOver.value = false
  if (!activeCampaignIdNumber.value || openedFolderId.value === null) return
  const rawId = event.dataTransfer?.getData('entity-id')
  if (!rawId) return
  const entityId = parseInt(rawId, 10)
  if (!Number.isFinite(entityId)) return
  const location = entitiesStore.locations.find(l => l.id === entityId)
  if (!location || location.folder_id !== openedFolderId.value) return
  try {
    await foldersStore.moveEntity(activeCampaignIdNumber.value, 'location', entityId, openedFolderId.value, null)
    onLocationMoved(location, null, null)
  }
  catch { onLocationMoveError(null) }
}
function onLocationMoved(location: Location, toFolderId: number | null, folderName: string | null) {
  entitiesStore.setFolderForEntity('locations', location.id, toFolderId)
  const msg = toFolderId === null
    ? $t('folders.movedOut', { name: location.name })
    : $t('folders.movedIn', { name: location.name, folder: folderName ?? '' })
  snackbarStore.success(msg)
}
function onLocationMoveError(_error: unknown) {
  snackbarStore.error($t('folders.moveError'))
}
function onFolderDeleted(folderId: number) {
  entitiesStore.clearFolderForEntities('locations', folderId)
  for (const loc of searchResults.value) {
    if ((loc as Location & { folder_id?: number | null }).folder_id === folderId) {
      (loc as Location & { folder_id?: number | null }).folder_id = null
    }
  }
}

async function confirmDelete() {
  if (!deletingLocation.value || !activeCampaignId.value!) return

  deleting.value = true

  try {
    // Delete location (cascade deletes children)
    const result = await $fetch<{ success: boolean, deletedCount: number, message: string }>(
      `/api/locations/${deletingLocation.value.id}`,
      { method: 'DELETE' },
    )

    // Show message if children were deleted
    if (result.deletedCount > 1) {
      // TODO: Show toast notification for deleted children
      // result.message contains the count
    }

    // Reload locations to reflect cascade deletions
    await entitiesStore.fetchLocations(activeCampaignId.value, true)

    showDeleteDialog.value = false
    deletingLocation.value = null
  }
  catch (error) {
    console.error('Failed to delete location:', error)
  }
  finally {
    deleting.value = false
  }
}

// ============================================================================
// Quick Link Context Menu
// ============================================================================
const quickLinkState = reactive({
  showContextMenu: false,
  showEntitySelectDialog: false,
  position: { x: 0, y: 0 },
  sourceEntity: { id: 0, name: '' },
  targetType: '' as 'NPC' | 'Item' | 'Location' | 'Faction' | 'Lore' | 'Player',
  relationType: '',
})

function openQuickLinkMenu(event: MouseEvent, location: Location) {
  quickLinkState.position = { x: event.clientX, y: event.clientY }
  quickLinkState.sourceEntity = { id: location.id, name: location.name }
  quickLinkState.showContextMenu = true
}

async function handleQuickLinkSelect({ targetType, relationType, entityId: linkedEntityId, entityName }: { targetType: string, relationType: string, entityId?: number, entityName?: string }) {
  quickLinkState.showContextMenu = false
  if (linkedEntityId != null) {
    // Direct link — POST immediately without opening the dialog
    try {
      await $fetch('/api/entity-relations', {
        method: 'POST',
        body: {
          fromEntityId: quickLinkState.sourceEntity.id,
          toEntityId: linkedEntityId,
          relationType,
          campaignId: campaignStore.activeCampaignId,
        },
      })
      snackbarStore.success($t('quickLink.linkCreated', { name: entityName ?? '' }))
    }
    catch (err: unknown) {
      const e = err as { data?: { statusMessage?: string } }
      snackbarStore.error(e?.data?.statusMessage ?? $t('common.error'))
    }
    return
  }
  quickLinkState.targetType = targetType as typeof quickLinkState.targetType
  quickLinkState.relationType = relationType
  quickLinkState.showEntitySelectDialog = true
}

function handleLinked() {
  // Optionally reload data or show notification
  quickLinkState.showEntitySelectDialog = false
}
</script>

<style scoped>
/* ── Hero Card ─────────────────────────────────────────────────────── */
.location-hero-card {
  position: relative;
  width: 100%;
  height: 130px;
  border-radius: 8px;
  overflow: hidden;
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}

.location-hero-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.4);
}

.location-hero-bg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.location-hero-placeholder {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, rgba(var(--v-theme-primary), 0.3) 0%, rgba(60, 60, 100, 0.6) 100%);
}

.location-hero-gradient {
  position: absolute;
  inset: 0;
  background: linear-gradient(to top, rgba(0, 0, 0, 0.82) 0%, rgba(0, 0, 0, 0.3) 55%, transparent 100%);
}

/* ── Fantasy Light overrides ───────────────────────────────────────── */
:global(.v-theme--fantasy-light .location-hero-placeholder) {
  background: linear-gradient(135deg, rgba(91,127,149,0.18) 0%, rgba(64,101,123,0.32) 100%);
}
:global(.v-theme--fantasy-light .location-hero-placeholder .v-icon) {
  color: rgba(70,101,121,0.72) !important;
}
:global(.v-theme--fantasy-light .location-hero-gradient) {
  background: linear-gradient(to top, rgba(0,0,0,0.70) 0%, rgba(0,0,0,0.25) 55%, transparent 100%);
}
:global(.v-theme--fantasy-light .location-hero-card:hover) {
  box-shadow: 0 6px 20px rgba(48,76,96,0.24);
}

.location-hero-info {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 6px 8px 8px;
  z-index: 1;
}

.location-hero-name {
  font-size: 0.875rem;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.95);
  line-height: 1.25;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.location-hero-type-chip {
  font-size: 0.65rem;
}

.location-hero-actions {
  position: absolute;
  top: 4px;
  right: 4px;
  display: flex;
  gap: 2px;
  opacity: 0;
  transition: opacity 0.15s ease;
  z-index: 2;
}

.location-hero-card:hover .location-hero-actions {
  opacity: 1;
}

.location-hero-archived {
  opacity: 0.6;
}

.location-hero-highlighted {
  animation: hero-highlight 0.6s ease-in-out 2;
}

@keyframes hero-highlight {
  0%, 100% { box-shadow: none; }
  50% { box-shadow: 0 0 0 3px rgba(var(--v-theme-primary), 0.8); }
}

/* ── Floating Action Button ────────────────────────────────────────── */
.fab-create {
  position: fixed;
  bottom: 24px;
  right: 24px;
  z-index: 100;
}

/* ── Folder Pool ─────────────────────────────────────────────────── */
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
