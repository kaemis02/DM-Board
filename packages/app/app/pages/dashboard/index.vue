<template>
  <div class="boards-page">
    <!-- Page header -->
    <div class="boards-header">
      <h1 class="boards-title">{{ $t('boards.title') }}</h1>
      <v-spacer />
      <v-text-field
        v-model="search"
        :placeholder="$t('boards.search')"
        prepend-inner-icon="mdi-magnify"
        variant="outlined"
        density="compact"
        hide-details
        clearable
        class="boards-search"
      />
      <v-btn variant="outlined" prepend-icon="mdi-folder-plus" class="ml-2" @click="editFolder()">
        {{ $t('boards.newFolder') }}
      </v-btn>
      <v-btn color="primary" variant="flat" prepend-icon="mdi-plus" class="ml-2" @click="editBoard()">
        {{ $t('boards.newBoard') }}
      </v-btn>
    </div>

    <v-alert v-if="error" type="error" closable class="mb-4" @click:close="error = ''">{{ error }}</v-alert>
    <v-progress-linear v-if="loading" indeterminate class="mb-2" />

    <div v-if="campaignId" class="boards-content">
      <!-- Folder sections -->
      <template v-for="section in sections" :key="section.folderId ?? 'root'">
        <!-- Section header (folder or General) -->
        <div class="folder-section">
          <div
            v-if="section.folder"
            class="folder-header"
            @click="toggleFolder(section.folder.id)"
          >
            <v-icon
              :icon="collapsedFolders.has(section.folder.id) ? 'mdi-chevron-right' : 'mdi-chevron-down'"
              size="18"
              class="mr-1"
            />
            <v-icon icon="mdi-folder-outline" size="18" class="mr-2 folder-icon" />
            <span class="folder-name">{{ section.folder.name }}</span>
            <span class="folder-count ml-2">({{ section.boards.length }})</span>
            <v-spacer />
            <v-btn
              icon="mdi-pencil"
              size="x-small"
              variant="text"
              density="compact"
              :title="$t('boards.edit')"
              class="folder-action"
              @click.stop="editFolder(section.folder.id)"
            />
            <v-btn
              icon="mdi-delete-outline"
              size="x-small"
              variant="text"
              density="compact"
              :title="$t('boards.trash')"
              class="folder-action"
              @click.stop="remove({ kind: 'folder', id: section.folder.id, key: `f${section.folder.id}`, name: section.folder.name, depth: 0, archived: false, parentId: section.folder.parent_id })"
            />
          </div>
          <div v-else-if="hasFolders" class="folder-header folder-header--general">
            <v-icon icon="mdi-folder-open-outline" size="18" class="mr-2 folder-icon" />
            <span class="folder-name folder-name--general">{{ $t('boards.generalFolder') }}</span>
            <span class="folder-count ml-2">({{ section.boards.length }})</span>
          </div>

          <draggable
            v-if="!section.folder || !collapsedFolders.has(section.folder.id)"
            :list="section.boards"
            item-key="id"
            tag="div"
            class="boards-grid"
            :animation="200"
            ghost-class="board-drag-ghost"
            :disabled="!!search"
            group="boards"
            :data-folder-id="section.folderId ?? 'root'"
            @end="(e) => onBoardDragEnd(e, section.folderId)"
          >
            <template #item="{ element: board }">
            <div
              class="board-card"
              :class="{ 'board-card--archived': board.archived_at }"
              @click="router.push(`/dashboard/${board.id}`)"
            >
              <!-- Background gradient -->
              <div class="board-card__bg" :style="boardGradient(board)" />

              <!-- Archived badge -->
              <v-chip
                v-if="board.archived_at"
                size="x-small"
                color="warning"
                variant="tonal"
                class="board-card__archive-badge"
              >
                {{ $t('boards.archived') }}
              </v-chip>

              <!-- Board type badge -->
              <v-chip
                v-if="board.board_type && board.board_type !== 'blank'"
                size="x-small"
                color="primary"
                variant="tonal"
                class="board-card__type-badge"
              >
                {{ board.board_type }}
              </v-chip>

              <!-- Card content -->
              <div class="board-card__content">
                <div class="board-card__name">{{ board.name }}</div>
                <div class="board-card__meta">
                  <v-icon icon="mdi-view-dashboard-outline" size="12" class="mr-1" />
                  {{ board.width / 100 }}×{{ board.height / 100 }}
                </div>
              </div>

              <!-- Hover actions -->
              <div class="board-card__actions" @click.stop>
                <v-btn
                  icon="mdi-content-copy"
                  size="x-small"
                  variant="flat"
                  color="surface"
                  :title="$t('boards.duplicate')"
                  class="board-action-btn"
                  @click.stop="duplicate(board.id)"
                />
                <v-menu>
                  <template #activator="{ props: menuProps }">
                    <v-btn
                      icon="mdi-dots-vertical"
                      size="x-small"
                      variant="flat"
                      color="surface"
                      class="board-action-btn"
                      v-bind="menuProps"
                      @click.stop
                    />
                  </template>
                  <v-list density="compact">
                    <v-list-item prepend-icon="mdi-pencil" :title="$t('boards.edit')" @click="editBoard(board.id)" />
                    <v-list-item v-if="folders.length > 0" prepend-icon="mdi-folder-move-outline" :title="$t('boards.moveToFolder')" @click.stop="openMoveDialog(board)" />
                    <v-list-item
                      :prepend-icon="board.archived_at ? 'mdi-archive-arrow-up' : 'mdi-archive-arrow-down'"
                      :title="$t(board.archived_at ? 'boards.unarchive' : 'boards.archive')"
                      @click="archive(board.id, !board.archived_at)"
                    />
                    <v-divider />
                    <v-list-item prepend-icon="mdi-delete-outline" :title="$t('common.delete')" color="error" @click="confirmDeleteBoard(board)" />
                  </v-list>
                </v-menu>
              </div>
            </div>
            </template>

            <!-- Empty folder placeholder (slot) -->
            <template #footer>
              <div v-if="section.boards.length === 0 && !search" class="boards-empty-folder">
                <v-icon icon="mdi-view-dashboard-variant-outline" size="32" class="mb-2" />
                <p>{{ $t('boards.emptyFolder') }}</p>
                <v-btn size="small" variant="outlined" prepend-icon="mdi-plus" @click="editBoard(undefined, section.folderId)">
                  {{ $t('boards.newBoard') }}
                </v-btn>
              </div>
            </template>
          </draggable>
        </div>
      </template>

      <!-- No boards at all -->
      <div v-if="sections.length === 0 && !loading" class="boards-empty-state">
        <v-icon icon="mdi-view-dashboard-outline" size="64" class="mb-4" />
        <h3 class="boards-empty-title">{{ $t('boards.noBoards') }}</h3>
        <p class="boards-empty-desc">{{ $t('boards.noBoardsHint') }}</p>
        <v-btn color="primary" prepend-icon="mdi-plus" class="mt-4" @click="editBoard()">
          {{ $t('boards.newBoard') }}
        </v-btn>
      </div>
    </div>

    <v-alert v-else type="info">{{ $t('boards.chooseCampaign') }}</v-alert>

    <!-- Delete board confirmation dialog -->
    <v-dialog v-model="showDeleteBoardDialog" max-width="400">
      <v-card :title="$t('common.delete')">
        <v-card-text>
          {{ $t('boards.deleteConfirm', { name: deleteBoardTarget?.name }) }}
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn @click="showDeleteBoardDialog = false">{{ $t('common.cancel') }}</v-btn>
          <v-btn color="error" @click="executeDeleteBoard">{{ $t('common.delete') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Move to folder dialog -->
    <v-dialog v-model="showMoveDialog" max-width="380">
      <v-card :title="$t('boards.moveToFolder')">
        <v-card-text>
          <v-select
            v-model="movingBoardFolderId"
            :items="moveFolderOptions"
            :label="$t('boards.parent')"
            item-title="title"
            item-value="value"
          />
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn @click="showMoveDialog = false">{{ $t('boards.cancel') }}</v-btn>
          <v-btn color="primary" @click="confirmMoveBoard">{{ $t('boards.save') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Create / edit dialog -->
    <v-dialog v-model="dialog" max-width="500">
      <v-card :title="$t(form.kind === 'folder' ? 'boards.folder' : 'boards.board')">
        <v-card-text>
          <v-text-field v-model="form.name" :label="$t('boards.name')" maxlength="200" autofocus />
          <v-select v-model="form.parentId" :items="folderOptions" :label="$t('boards.parent')" item-title="title" item-value="value" />
          <v-select
            v-if="form.kind === 'board' && form.id === null"
            v-model="form.template"
            :items="templateOptions"
            :label="$t('boards.template')"
            item-title="title"
            item-value="value"
            density="compact"
            class="mt-2"
          />
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn @click="dialog = false">{{ $t('boards.cancel') }}</v-btn>
          <v-btn color="primary" :disabled="!form.name.trim()" @click="save">{{ $t('boards.save') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup lang="ts">
import draggable from 'vuedraggable'
import { useTheme } from 'vuetify'

interface Folder { id: number, name: string, parent_id: number | null, display_order: number }
interface Board { id: number, name: string, folder_id: number | null, display_order: number, width: number, height: number, settings_json: string, background_asset_id: number | null, background_storage_key: string | null, board_type: string | null, archived_at: string | null }
interface Tile { id: number, board_id: number }
interface TreeItem { key: string, kind: 'folder' | 'board', id: number, name: string, depth: number, archived: boolean, parentId: number | null }
interface Section { folderId: number | null, folder: Folder | null, boards: Board[] }

const request = $fetch as (url: string, options?: Record<string, unknown>) => Promise<unknown>
const { t } = useI18n()
const router = useRouter()
const theme = useTheme()
const isLightMode = computed(() => !theme.global.current.value.dark)
const campaignStore = useCampaignStore()
const campaignId = computed(() => campaignStore.activeCampaignIdNumber)
const base = computed(() => `/api/campaigns/${campaignId.value}/dashboard`)

const folders = ref<Folder[]>([])
const boards = ref<Board[]>([])
const trashedFolders = ref<Folder[]>([])
const trashedBoards = ref<Board[]>([])
const trashedTiles = ref<Tile[]>([])
const loading = ref(false)
const error = ref('')
const search = ref('')
const dialog = ref(false)
let loadGeneration = 0
const collapsedFolders = ref(new Set<number>())
const lastOpenFolderId = ref<number | null>(null)

function toggleFolder(id: number) {
  const next = new Set(collapsedFolders.value)
  if (next.has(id)) {
    next.delete(id)
    lastOpenFolderId.value = id
  }
  else next.add(id)
  collapsedFolders.value = next
}

const form = reactive<{ kind: 'folder' | 'board', id: number | null, name: string, parentId: number | null, template: string }>({
  kind: 'board', id: null, name: '', parentId: null, template: 'blank',
})

const folderOptions = computed(() => [
  { title: t('boards.root'), value: null },
  ...folders.value.filter(f => form.kind !== 'folder' || f.id !== form.id).map(f => ({ title: f.name, value: f.id })),
])

const templateOptions = computed(() => [
  { title: t('boards.templateBlank'), value: 'blank' },
  { title: t('boards.templateSession'), value: 'session' },
  { title: t('boards.templateCombat'), value: 'combat' },
  { title: t('boards.templateExploration'), value: 'exploration' },
])

const hasFolders = computed(() => folders.value.length > 0)

const filteredBoards = computed(() => {
  const q = (search.value || '').toLocaleLowerCase()
  if (!q) return boards.value
  return boards.value.filter(b => b.name.toLocaleLowerCase().includes(q))
})

const sections = computed<Section[]>(() => {
  const result: Section[] = []
  // Sort folders by display order
  const sortedFolders = [...folders.value].sort((a, b) => a.display_order - b.display_order || a.name.localeCompare(b.name))
  for (const folder of sortedFolders) {
    const folderBoards = filteredBoards.value
      .filter(b => b.folder_id === folder.id)
      .sort((a, b) => a.display_order - b.display_order || a.name.localeCompare(b.name))
    if (!search.value || folderBoards.length > 0) {
      result.push({ folderId: folder.id, folder, boards: folderBoards })
    }
  }
  // Root boards (no folder)
  const rootBoards = filteredBoards.value
    .filter(b => b.folder_id === null)
    .sort((a, b) => a.display_order - b.display_order || a.name.localeCompare(b.name))
  if (rootBoards.length > 0 || (folders.value.length === 0)) {
    result.push({ folderId: null, folder: null, boards: rootBoards })
  }
  return result
})

const BOARD_TYPE_COLORS: Record<string, string> = {
  session: '#4a90d9',
  combat: '#c62828',
  exploration: '#2e7d32',
}

function boardGradient(board: Board): Record<string, string> {
  const type = board.board_type || 'blank'
  const color = BOARD_TYPE_COLORS[type] ?? 'var(--dm-accent, #c9a84c)'
  const light = isLightMode.value
  if (board.background_storage_key) {
    const overlay = light
      ? 'rgba(242,232,210,0.30) 0%, rgba(220,210,185,0.55) 100%'
      : 'rgba(0,0,0,0.35) 0%, rgba(0,0,0,0.65) 100%'
    return {
      '--board-accent': color,
      background: `linear-gradient(to bottom, ${overlay}), url('/uploads/${board.background_storage_key}') center/cover no-repeat`,
    }
  }
  return {
    '--board-accent': color,
    background: `linear-gradient(135deg, color-mix(in srgb, ${color} 20%, transparent), transparent 65%), var(--dm-bg-surface, #211C1B)`,
  }
}

const trash = computed(() => [
  ...trashedFolders.value.map(f => ({ key: `f${f.id}`, kind: 'folder' as const, id: f.id, name: f.name })),
  ...trashedBoards.value.map(b => ({ key: `b${b.id}`, kind: 'board' as const, id: b.id, name: b.name })),
  ...trashedTiles.value.filter(tile => boards.value.some(board => board.id === tile.board_id)).map(tile => ({ key: `t${tile.id}`, kind: 'tile' as const, id: tile.id, boardId: tile.board_id, name: `${t('boards.tile')} #${tile.id}` })),
])

async function load() {
  const generation = ++loadGeneration
  folders.value = []
  boards.value = []
  trashedFolders.value = []
  trashedBoards.value = []
  trashedTiles.value = []
  if (!campaignId.value) {
    loading.value = false
    return
  }
  loading.value = true
  try {
    const data = await request(base.value) as { folders: Folder[], boards: Board[], trashedFolders: Folder[], trashedBoards: Board[], trashedTiles: Tile[] }
    if (generation !== loadGeneration) return
    folders.value = data.folders
    boards.value = data.boards
    trashedFolders.value = data.trashedFolders
    trashedBoards.value = data.trashedBoards
    trashedTiles.value = data.trashedTiles
  }
  catch { if (generation === loadGeneration) error.value = t('boards.loadError') }
  finally { if (generation === loadGeneration) loading.value = false }
}

function editFolder(id?: number) {
  const f = folders.value.find(f => f.id === id)
  Object.assign(form, { kind: 'folder', id: id ?? null, name: f?.name ?? '', parentId: f?.parent_id ?? null })
  dialog.value = true
}

function editBoard(id?: number, folderId?: number | null) {
  const b = boards.value.find(b => b.id === id)
  Object.assign(form, { kind: 'board', id: id ?? null, name: b?.name ?? '', parentId: b?.folder_id ?? folderId ?? lastOpenFolderId.value, template: 'blank' })
  dialog.value = true
}

const TEMPLATE_TILES: Record<string, Array<{ kind: 'markdown', data: { version: 1, markdown: string }, x: number, y: number, width: number, height: number, zIndex: number }>> = {
  blank: [],
  session: [
    { kind: 'markdown', data: { version: 1, markdown: '## Session Notes\n\n' }, x: 20, y: 20, width: 560, height: 240, zIndex: 1 },
    { kind: 'markdown', data: { version: 1, markdown: '## NPCs to Feature\n\n' }, x: 600, y: 20, width: 560, height: 240, zIndex: 2 },
    { kind: 'markdown', data: { version: 1, markdown: '## Key Locations\n\n' }, x: 1180, y: 20, width: 560, height: 240, zIndex: 3 },
    { kind: 'markdown', data: { version: 1, markdown: '## Agenda & Objectives\n\n' }, x: 20, y: 280, width: 860, height: 340, zIndex: 4 },
  ],
  combat: [
    { kind: 'markdown', data: { version: 1, markdown: '## Initiative Order\n\n1. \n2. \n3. \n4. \n' }, x: 20, y: 20, width: 360, height: 600, zIndex: 1 },
    { kind: 'markdown', data: { version: 1, markdown: '## Encounter Notes\n\n' }, x: 400, y: 20, width: 560, height: 340, zIndex: 2 },
    { kind: 'markdown', data: { version: 1, markdown: '## Loot & Rewards\n\n' }, x: 980, y: 20, width: 400, height: 240, zIndex: 3 },
  ],
  exploration: [
    { kind: 'markdown', data: { version: 1, markdown: '## Location\n\n' }, x: 20, y: 20, width: 740, height: 240, zIndex: 1 },
    { kind: 'markdown', data: { version: 1, markdown: '## Clues & Evidence\n\n' }, x: 780, y: 20, width: 560, height: 240, zIndex: 2 },
    { kind: 'markdown', data: { version: 1, markdown: '## Discoveries\n\n' }, x: 20, y: 280, width: 560, height: 340, zIndex: 3 },
  ],
}

function boardBody(b: Board) {
  return { name: b.name, folderId: b.folder_id, order: b.display_order, width: b.width, height: b.height, settings: JSON.parse(b.settings_json), backgroundAssetId: b.background_asset_id, boardType: b.board_type, archived: !!b.archived_at }
}

async function action(fn: () => Promise<unknown>) {
  try {
    error.value = ''
    await fn()
    await load()
  }
  catch { error.value = t('boards.saveError') }
}

async function save() {
  await action(async () => {
    if (form.kind === 'folder') {
      const current = folders.value.find(f => f.id === form.id)
      await request(`${base.value}/folders${form.id ? `/${form.id}` : ''}`, { method: form.id ? 'PUT' : 'POST', body: { name: form.name, parentId: form.parentId, order: current?.display_order ?? folders.value.length + boards.value.length } })
    }
    else {
      const current = boards.value.find(b => b.id === form.id)
      const body = current ? { ...boardBody(current), name: form.name, folderId: form.parentId } : { name: form.name, folderId: form.parentId, order: folders.value.length + boards.value.length }
      const result = await request(`${base.value}/boards${form.id ? `/${form.id}` : ''}`, { method: form.id ? 'PUT' : 'POST', body }) as { board: { id: number } }
      if (!form.id && form.template && form.template !== 'blank') {
        const tiles = TEMPLATE_TILES[form.template] ?? []
        for (const tpl of tiles) {
          await request(`${base.value}/boards/${result.board.id}/tiles`, { method: 'POST', body: { ...tpl, uuid: crypto.randomUUID(), locked: false } })
        }
        dialog.value = false
        return
      }
    }
    dialog.value = false
  })
}

async function archive(id: number, archived: boolean) {
  const b = boards.value.find(b => b.id === id)!
  await action(() => request(`${base.value}/boards/${id}`, { method: 'PUT', body: { ...boardBody(b), archived } }))
}

async function duplicate(id: number) {
  await action(() => request(`${base.value}/boards/${id}/duplicate`, { method: 'POST' }))
}

async function remove(item: TreeItem) {
  await action(() => request(`${base.value}/${item.kind === 'folder' ? 'folders' : 'boards'}/${item.id}`, { method: 'DELETE' }))
}

const showDeleteBoardDialog = ref(false)
const deleteBoardTarget = ref<Board | null>(null)

function confirmDeleteBoard(board: Board) {
  deleteBoardTarget.value = board
  showDeleteBoardDialog.value = true
}

async function executeDeleteBoard() {
  if (!deleteBoardTarget.value) return
  showDeleteBoardDialog.value = false
  await action(() => request(`${base.value}/boards/${deleteBoardTarget.value!.id}`, { method: 'DELETE' }))
  deleteBoardTarget.value = null
}

// Move to folder
const showMoveDialog = ref(false)
const movingBoard = ref<Board | null>(null)
const movingBoardFolderId = ref<number | null>(null)

const moveFolderOptions = computed(() => [
  { title: t('boards.root'), value: null },
  ...folders.value.map(f => ({ title: f.name, value: f.id })),
])

function openMoveDialog(board: Board) {
  movingBoard.value = board
  movingBoardFolderId.value = board.folder_id
  showMoveDialog.value = true
}

async function confirmMoveBoard() {
  if (!movingBoard.value) return
  const b = movingBoard.value
  await action(() => request(`${base.value}/boards/${b.id}`, {
    method: 'PUT',
    body: { ...boardBody(b), folderId: movingBoardFolderId.value },
  }))
  showMoveDialog.value = false
  movingBoard.value = null
}

// Drag-to-reorder boards within a section, or drag to a different folder
async function onBoardDragEnd(event: { oldIndex: number, newIndex: number, from: HTMLElement, to: HTMLElement }, folderId: number | null) {
  const toFolderIdStr = (event.to as HTMLElement)?.dataset?.folderId
  const toFolderId = toFolderIdStr === 'root' || toFolderIdStr === undefined ? null : Number(toFolderIdStr)
  const isCrossSection = event.from !== event.to

  if (isCrossSection) {
    // Find the board that was at oldIndex in the source section before the drag
    const sourceBoards = boards.value
      .filter(b => b.folder_id === folderId && !b.archived_at)
      .sort((a, b) => a.display_order - b.display_order || a.name.localeCompare(b.name))
    const moved = sourceBoards[event.oldIndex]
    if (!moved) return
    // Optimistically update folder_id locally
    const idx = boards.value.findIndex(b => b.id === moved.id)
    if (idx !== -1) boards.value[idx] = { ...boards.value[idx]!, folder_id: toFolderId }
    // Persist folder change
    const b = boards.value.find(bb => bb.id === moved.id)!
    await action(() => request(`${base.value}/boards/${moved.id}`, {
      method: 'PUT',
      body: { ...boardBody(b), folderId: toFolderId, order: event.newIndex * 10 },
    }))
    return
  }

  if (event.oldIndex === event.newIndex) return

  const sectionBoards = boards.value
    .filter(b => b.folder_id === folderId && !b.archived_at)
    .sort((a, b) => a.display_order - b.display_order || a.name.localeCompare(b.name))

  const moved = sectionBoards.splice(event.oldIndex, 1)[0]
  if (!moved) return
  sectionBoards.splice(event.newIndex, 0, moved)

  // Apply new display_order values
  sectionBoards.forEach((b, i) => {
    const newOrder = i * 10
    const idx = boards.value.findIndex(bb => bb.id === b.id)
    if (idx !== -1) {
      boards.value[idx] = { ...boards.value[idx]!, display_order: newOrder }
    }
  })

  // Persist (fire without blocking)
  for (let i = 0; i < sectionBoards.length; i++) {
    const b = boards.value.find(bb => bb.id === sectionBoards[i]!.id)
    if (b) {
      request(`${base.value}/boards/${b.id}`, {
        method: 'PUT',
        body: { ...boardBody(b), order: i * 10 },
      }).catch(() => {})
    }
  }
}

watch(campaignId, load, { immediate: true })
</script>

<style scoped>
.boards-page {
  padding: 24px 28px;
  max-width: 1400px;
  margin: 0 auto;
}

.boards-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 28px;
  flex-wrap: wrap;
}

.boards-title {
  font-family: var(--dm-font-brand, 'Cinzel', Georgia);
  font-size: 1.6rem;
  font-weight: 700;
  color: var(--dm-accent, #c9a84c);
  letter-spacing: 0.04em;
  text-transform: uppercase;
  margin: 0;
}

.boards-search {
  width: 240px;
  flex-shrink: 0;
}

/* Folder sections */
.folder-section {
  margin-bottom: 32px;
}

.folder-header {
  display: flex;
  align-items: center;
  padding: 8px 12px;
  margin-bottom: 14px;
  border-bottom: 1px solid var(--dm-accent, #c9a84c);
  cursor: pointer;
  border-radius: 4px 4px 0 0;
  transition: background 0.15s;
}

.folder-header:hover {
  background: rgba(var(--dm-accent-rgb), 0.06);
}

.folder-header--general {
  cursor: default;
  border-bottom-color: rgba(var(--v-theme-on-surface, 255,255,255), 0.12);
}

.folder-icon {
  color: var(--dm-accent, #c9a84c);
  opacity: 0.8;
}

.folder-name {
  font-family: var(--dm-font-brand, 'Cinzel', Georgia);
  font-size: 0.9rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--dm-accent, #c9a84c);
}

.folder-name--general {
  color: rgba(var(--v-theme-on-surface, 255,255,255), 0.5);
}

.folder-count {
  font-size: 0.75rem;
  color: rgba(var(--v-theme-on-surface, 255,255,255), 0.4);
}

.folder-action {
  opacity: 0;
  transition: opacity 0.15s;
}

.folder-header:hover .folder-action {
  opacity: 1;
}

/* Board grid */
.boards-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 16px;
}

/* Drag ghost */
.board-drag-ghost {
  opacity: 0.4;
  border: 2px dashed var(--dm-accent, #c9a84c);
}

/* Board card */
.board-card {
  position: relative;
  border-radius: 8px;
  border: 1px solid var(--dm-glass-border, rgba(198,154,80,0.42));
  border-top: 2px solid var(--dm-accent, #C69A50);
  background: linear-gradient(160deg, var(--dm-bg-elevated, #28221F) 0%, var(--dm-bg-surface, #211C1B) 100%);
  overflow: hidden;
  cursor: pointer;
  min-height: 130px;
  display: flex;
  flex-direction: column;
  transition: transform 0.18s ease, box-shadow 0.18s, border-color 0.18s;
  box-shadow: 0 2px 6px rgba(0,0,0,0.28);
}

.board-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 18px rgba(0,0,0,0.36);
  border-color: rgba(229,182,93,0.65);
}

.board-card--archived {
  opacity: 0.6;
}

/* Card background — computed inline per board */
.board-card__bg {
  position: absolute;
  inset: 0;
  z-index: 0;
  border-radius: 8px;
}

/* Badges */
.board-card__archive-badge,
.board-card__type-badge {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 2;
  text-transform: capitalize;
}

.board-card__type-badge {
  right: auto;
  left: 8px;
}

/* Card content */
.board-card__content {
  position: relative;
  z-index: 1;
  padding: 14px 14px 10px;
  margin-top: auto;
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
}

.board-card__name {
  font-family: var(--dm-font-brand, 'Cinzel', Georgia);
  font-size: 0.9rem;
  font-weight: 600;
  line-height: 1.3;
  color: var(--dm-text-primary, rgba(255,255,255,0.92));
  word-break: break-word;
}

.board-card__meta {
  display: flex;
  align-items: center;
  margin-top: 6px;
  font-size: 0.72rem;
  color: var(--dm-text-secondary, rgba(200,210,255,0.5));
}

/* Hover actions */
.board-card__actions {
  position: absolute;
  top: 6px;
  right: 6px;
  z-index: 3;
  display: flex;
  gap: 2px;
  opacity: 0;
  transition: opacity 0.15s;
}

.board-card:hover .board-card__actions {
  opacity: 1;
}

.board-action-btn {
  min-width: 28px !important;
  width: 28px !important;
  height: 28px !important;
}

/* Empty states */
.boards-empty-folder {
  grid-column: 1 / -1;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 32px;
  color: rgba(var(--v-theme-on-surface, 200,200,200), 0.4);
  font-size: 0.85rem;
  text-align: center;
}

.boards-empty-state {
  text-align: center;
  padding: 80px 32px;
  color: rgba(var(--v-theme-on-surface, 200,200,200), 0.4);
}

.boards-empty-title {
  font-family: var(--dm-font-brand, 'Cinzel', Georgia);
  font-size: 1.1rem;
  font-weight: 600;
  margin-bottom: 8px;
}

.boards-empty-desc {
  font-size: 0.85rem;
  opacity: 0.75;
}

/* Fantasy Light overrides for board cards */
:global(.v-theme--fantasy-light) .board-card {
  box-shadow: 0 2px 8px rgba(48,76,96,0.12);
  border-color: rgba(91,127,149,0.28);
}
:global(.v-theme--fantasy-light) .board-card:hover {
  box-shadow: 0 5px 16px rgba(48,76,96,0.20);
  border-color: rgba(91,127,149,0.58);
}
</style>
