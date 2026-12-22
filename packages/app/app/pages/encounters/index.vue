<template>
  <v-container>
    <UiPageHeader :title="$t('encounters.title')" :subtitle="$t('encounters.subtitle')">
      <template #actions>
        <v-btn
          v-show="!encounterStore.isEncounterOpen"
          color="primary"
          prepend-icon="mdi-plus"
          size="large"
          @click="showCreateDialog = true"
        >
          {{ $t('encounters.create') }}
        </v-btn>
      </template>
    </UiPageHeader>

    <!-- Global Campaign Pinboard -->
    <div class="sticky-pinboard mb-4">
      <SharedPinboard ref="pinboardRef" />
    </div>

    <!-- Inline Encounter Detail -->
    <EncountersEncounterDetail v-if="encounterStore.isEncounterOpen" class="mb-4" />

    <!-- Folders row -->
    <SharedFolderRow
      v-if="activeCampaignIdNumber && !openedFolder && !encounterStore.isEncounterOpen"
      :campaign-id="activeCampaignIdNumber"
      entity-type="encounter"
      @open="onFolderOpen"
      @folder-deleted="onFolderDeleted"
      @drop-entity="onDropIntoFolder"
    />

    <!-- Folder-open view -->
    <SharedFolderOpenView v-if="openedFolder" :folder="openedFolder" @close="closeFolder">
      <template #contents>
        <v-row v-if="encountersInOpenFolder.length > 0">
          <v-col v-for="encounter in encountersInOpenFolder" :key="encounter.id" cols="12" md="6" lg="4">
            <div draggable="true" @dragstart="e => { e.dataTransfer?.setData('entity-id', String(encounter.id)); e.dataTransfer?.setData('entity-type', 'encounter') }">
              <v-card hover class="encounter-card" style="border-left: 3px solid var(--dm-accent, #c9a84c)" @click="encounterStore.openEncounter(encounter.id)">
                <v-card-title class="d-flex align-center pb-1"><v-icon icon="mdi-sword-cross" class="mr-2" color="primary" />{{ encounter.name }}</v-card-title>
                <v-card-text class="pt-2">
                  <v-chip size="small" :color="statusColor(encounter.status)" variant="tonal">{{ t(`encounters.statuses.${encounter.status}`) }}</v-chip>
                </v-card-text>
                <v-card-actions>
                  <v-btn variant="tonal" size="small" color="primary" prepend-icon="mdi-sword-cross" @click.stop="encounterStore.openEncounter(encounter.id)">{{ t('encounters.openTracker') }}</v-btn>
                  <v-spacer />
                  <v-btn icon="mdi-folder-arrow-left-outline" size="small" variant="text" color="primary" :title="t('folders.moveOut')" @click.stop="onDropOutOfFolder({ dataTransfer: { getData: () => String(encounter.id) } } as unknown as DragEvent)" />
                </v-card-actions>
              </v-card>
            </div>
          </v-col>
        </v-row>
        <div v-else class="text-center text-medium-emphasis py-6">{{ t('folders.empty') }}</div>
      </template>
      <template #pool>
        <div
          class="folder-pool-dropzone"
          :class="{ 'folder-pool-dropzone--active': poolDragOver }"
          @dragover.prevent="poolDragOver = true"
          @dragleave="poolDragOver = false"
          @drop.prevent="onDropOutOfFolder"
        >
          <div v-if="encountersAvailableForFolder.length === 0 && !poolDragOver" class="text-center text-medium-emphasis py-4">{{ t('folders.emptyPool') }}</div>
          <v-row v-else>
            <v-col v-for="enc in encountersAvailableForFolder" :key="enc.id" cols="12" sm="6" md="4">
              <div class="d-flex align-center ga-2 pa-2 rounded" style="background: var(--dm-bg-elevated);"
                draggable="true" @dragstart="e => { e.dataTransfer?.setData('entity-id', String(enc.id)); e.dataTransfer?.setData('entity-type', 'encounter') }">
                <v-icon size="16" color="secondary">mdi-sword-cross</v-icon>
                <span class="text-body-2 flex-grow-1 text-truncate">{{ enc.name }}</span>
                <v-btn icon="mdi-folder-arrow-right-outline" size="small" variant="text" color="primary" :title="t('folders.moveHere')" @click="moveIntoOpenFolder(enc)" />
              </div>
            </v-col>
          </v-row>
        </div>
      </template>
    </SharedFolderOpenView>

    <!-- Loading State -->
    <v-row v-if="!encounterStore.isEncounterOpen && encounterStore.loading">
      <v-col v-for="i in 3" :key="i" cols="12" md="6" lg="4">
        <v-skeleton-loader type="card" />
      </v-col>
    </v-row>

    <!-- Encounter Cards -->
    <v-row v-if="!openedFolder && !encounterStore.isEncounterOpen && !encounterStore.loading && encounterStore.encounters.filter(e => !e.folder_id).length > 0">
      <v-col v-for="encounter in encounterStore.encounters.filter(e => !e.folder_id)" :key="encounter.id" cols="12" md="6" lg="4">
        <div
          draggable="true"
          @dragstart="e => { e.dataTransfer?.setData('entity-id', String(encounter.id)); e.dataTransfer?.setData('entity-type', 'encounter') }"
        >
        <v-card
          hover
          :class="['encounter-card', { 'encounter-active': encounter.status === 'active' }]"
          style="border-left: 3px solid var(--dm-accent, #c9a84c)"
          @click="encounterStore.openEncounter(encounter.id)"
        >
          <v-card-title class="d-flex align-center pb-1">
            <v-icon icon="mdi-sword-cross" class="mr-2" color="primary" />
            {{ encounter.name }}
          </v-card-title>

          <v-card-text class="pt-2">
            <div class="d-flex flex-wrap ga-2">
              <v-chip
                size="small"
                :color="statusColor(encounter.status)"
                variant="tonal"
              >
                {{ $t(`encounters.statuses.${encounter.status}`) }}
              </v-chip>

              <v-chip
                v-if="encounter._participantCount"
                size="small"
                variant="tonal"
                prepend-icon="mdi-account-group"
              >
                {{ encounter._participantCount }} {{ $t('encounters.participants') }}
              </v-chip>

              <v-chip
                v-if="encounter.status === 'active'"
                size="small"
                color="warning"
                variant="flat"
                prepend-icon="mdi-refresh"
              >
                {{ $t('encounters.round') }} {{ encounter.round }}
              </v-chip>
            </div>

            <div class="text-body-small text-medium-emphasis mt-2">
              {{ formatDate(encounter.created_at) }}
            </div>
          </v-card-text>

          <v-card-actions>
            <v-btn
              :color="encounter.status === 'active' ? 'warning' : 'primary'"
              variant="tonal"
              size="small"
              prepend-icon="mdi-sword-cross"
              @click.stop="encounterStore.openEncounter(encounter.id)"
            >
              {{ encounter.status === 'active' ? $t('encounters.resume') : $t('encounters.openTracker') }}
            </v-btn>
            <v-spacer />
            <v-btn icon="mdi-delete" size="small" variant="text" color="error" @click.stop="startDelete(encounter)" />
          </v-card-actions>
        </v-card>
        </div>
      </v-col>
    </v-row>

    <!-- Empty State -->
    <ClientOnly v-if="!openedFolder && !encounterStore.isEncounterOpen && !encounterStore.loading && encounterStore.encounters.length === 0 && encounterStore.loaded">
      <v-empty-state
        icon="mdi-sword-cross"
        :title="$t('encounters.empty')"
        :text="$t('encounters.emptyText')"
      >
        <template #actions>
          <v-btn color="primary" prepend-icon="mdi-plus" @click="showCreateDialog = true">
            {{ $t('encounters.create') }}
          </v-btn>
        </template>
      </v-empty-state>
      <template #fallback>
        <v-container class="text-center py-16">
          <v-icon icon="mdi-sword-cross" size="64" color="grey" class="mb-4" />
          <h2 class="text-headline-medium mb-2">{{ $t('encounters.empty') }}</h2>
          <p class="text-body-large text-medium-emphasis mb-4">{{ $t('encounters.emptyText') }}</p>
          <v-btn color="primary" prepend-icon="mdi-plus" @click="showCreateDialog = true">
            {{ $t('encounters.create') }}
          </v-btn>
        </v-container>
      </template>
    </ClientOnly>

    <!-- Create Dialog -->
    <ClientOnly>
      <v-dialog v-model="showCreateDialog" max-width="500" persistent>
        <v-card>
          <v-card-title>{{ $t('encounters.create') }}</v-card-title>
          <v-card-text>
            <v-text-field
              v-model="newEncounterName"
              :label="$t('encounters.name')"
              autofocus
              @keyup.enter="createEncounter"
            />
          </v-card-text>
          <v-card-actions>
            <v-spacer />
            <v-btn @click="showCreateDialog = false">{{ $t('common.cancel') }}</v-btn>
            <v-btn color="primary" :loading="creating" :disabled="!newEncounterName.trim()" @click="createEncounter">
              {{ $t('common.create') }}
            </v-btn>
          </v-card-actions>
        </v-card>
      </v-dialog>
    </ClientOnly>

    <!-- Delete Confirmation -->
    <ClientOnly>
      <UiDeleteConfirmDialog
        v-model="showDeleteDialog"
        :title="$t('encounters.deleteTitle')"
        :message="$t('encounters.deleteConfirm', { name: deletingEncounter?.name })"
        :loading="deleting"
        @confirm="confirmDelete"
        @cancel="showDeleteDialog = false"
      />
    </ClientOnly>

  </v-container>
</template>

<script setup lang="ts">
import type { Encounter } from '~~/types/encounter'
import SharedFolderRow from '~/components/shared/FolderRow.vue'
import SharedFolderOpenView from '~/components/shared/FolderOpenView.vue'

const { t } = useI18n()
const campaignStore = useCampaignStore()
const encounterStore = useEncounterStore()
const snackbarStore = useSnackbarStore()
const foldersStore = useFoldersStore()

const activeCampaignId = computed(() => campaignStore.activeCampaignId)
const activeCampaignIdNumber = computed(() => campaignStore.activeCampaignIdNumber)

// Folder state
const openedFolderId = ref<number | null>(null)
const poolDragOver = ref(false)
const openedFolder = computed(() => {
  if (openedFolderId.value === null || !activeCampaignIdNumber.value) return null
  return foldersStore.folders(activeCampaignIdNumber.value, 'encounter').find(f => f.id === openedFolderId.value) ?? null
})
const encountersInOpenFolder = computed(() => {
  if (openedFolderId.value === null) return []
  return encounterStore.encounters.filter(e => e.folder_id === openedFolderId.value)
})
const encountersAvailableForFolder = computed(() => {
  return encounterStore.encounters.filter(e => !e.folder_id)
})

// Fetch encounters via store
if (import.meta.client) {
  watch(activeCampaignId, (id) => {
    if (id) encounterStore.fetchEncounters(id, true)
  }, { immediate: true })
  watch(activeCampaignIdNumber, (id) => {
    if (id) foldersStore.load(id, 'encounter')
  }, { immediate: true })
}

// Folder handlers
function onFolderOpen(folder: { id: number }) { openedFolderId.value = folder.id }
function closeFolder() { openedFolderId.value = null }
async function moveIntoOpenFolder(encounter: Encounter) {
  if (openedFolderId.value === null || !activeCampaignIdNumber.value) return
  const target = openedFolderId.value
  try {
    await foldersStore.moveEntity(activeCampaignIdNumber.value, 'encounter', encounter.id, encounter.folder_id ?? null, target)
    encounterStore.setFolderForEncounter(encounter.id, target)
    snackbarStore.success(t('folders.movedIn', { name: encounter.name, folder: openedFolder.value?.name ?? '' }))
  }
  catch { snackbarStore.error(t('folders.moveError')) }
}
async function onDropIntoFolder(folderId: number, entityId: number) {
  if (!activeCampaignIdNumber.value) return
  const encounter = encounterStore.encounters.find(e => e.id === entityId)
  if (!encounter) return
  try {
    await foldersStore.moveEntity(activeCampaignIdNumber.value, 'encounter', entityId, encounter.folder_id ?? null, folderId)
    encounterStore.setFolderForEncounter(entityId, folderId)
    snackbarStore.success(t('folders.movedIn', { name: encounter.name, folder: foldersStore.folders(activeCampaignIdNumber.value, 'encounter').find(f => f.id === folderId)?.name ?? '' }))
  }
  catch { snackbarStore.error(t('folders.moveError')) }
}
async function onDropOutOfFolder(event: DragEvent) {
  poolDragOver.value = false
  if (!activeCampaignIdNumber.value || openedFolderId.value === null) return
  const rawId = event.dataTransfer?.getData('entity-id')
  if (!rawId) return
  const entityId = parseInt(rawId, 10)
  if (!Number.isFinite(entityId)) return
  const encounter = encounterStore.encounters.find(e => e.id === entityId)
  if (!encounter || encounter.folder_id !== openedFolderId.value) return
  try {
    await foldersStore.moveEntity(activeCampaignIdNumber.value, 'encounter', entityId, openedFolderId.value, null)
    encounterStore.setFolderForEncounter(entityId, null)
    snackbarStore.success(t('folders.movedOut', { name: encounter.name }))
  }
  catch { snackbarStore.error(t('folders.moveError')) }
}
function onFolderDeleted(folderId: number) {
  encounterStore.clearFolderForEncounters(folderId)
}

// Create
const showCreateDialog = ref(false)
const newEncounterName = ref('')
const creating = ref(false)

async function createEncounter() {
  if (!newEncounterName.value.trim() || !activeCampaignId.value) return

  creating.value = true
  try {
    const encounter = await encounterStore.createEncounter(activeCampaignId.value, newEncounterName.value.trim())
    if (encounter) {
      showCreateDialog.value = false
      newEncounterName.value = ''
    }
    else {
      snackbarStore.error(t('common.error'))
    }
  }
  finally {
    creating.value = false
  }
}

// Delete
const showDeleteDialog = ref(false)
const deletingEncounter = ref<Encounter | null>(null)
const deleting = ref(false)

function startDelete(encounter: Encounter) {
  deletingEncounter.value = encounter
  showDeleteDialog.value = true
}

async function confirmDelete() {
  if (!deletingEncounter.value) return

  deleting.value = true
  try {
    const success = await encounterStore.deleteEncounter(deletingEncounter.value.id)
    if (success) {
      showDeleteDialog.value = false
      deletingEncounter.value = null
    }
    else {
      snackbarStore.error(t('common.error'))
    }
  }
  finally {
    deleting.value = false
  }
}

// Helpers
function statusColor(status: string) {
  switch (status) {
    case 'setup': return 'grey'
    case 'initiative': return 'info'
    case 'active': return 'success'
    case 'finished': return 'default'
    default: return 'grey'
  }
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString()
}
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

.encounter-card {
  background: var(--dm-glass-bg, rgba(var(--v-theme-surface), 1)) !important;
  transition: all 0.3s ease;
}

.encounter-card:hover {
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3), 0 0 0 1px var(--dm-accent, #c9a84c) !important;
}

.encounter-card :deep(.v-card-title) {
  font-family: var(--dm-font-brand, 'Cinzel', Georgia, serif);
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--dm-accent, #c9a84c);
  letter-spacing: 0.02em;
}

/* Active encounter card — subtle pulse border */
.encounter-active {
  border-color: rgba(var(--v-theme-warning), 0.8) !important;
  box-shadow: 0 0 0 2px rgba(var(--v-theme-warning), 0.1);
}
</style>
