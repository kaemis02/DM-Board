<template>
  <div>
    <!-- Column toolbar -->
    <div class="d-flex align-center ga-2 mb-4 flex-wrap">
      <v-btn
        color="primary"
        variant="outlined"
        density="compact"
        prepend-icon="mdi-table-column-plus-after"
        @click="openAddColumnDialog"
      >
        {{ $t('referenceData.customTabs.addColumn') }}
      </v-btn>
      <v-btn
        color="primary"
        density="compact"
        prepend-icon="mdi-plus"
        :disabled="!normalizedColumns.length"
        @click="addRow"
      >
        {{ $t('referenceData.customTabs.addRow') }}
      </v-btn>
    </div>

    <!-- Empty: no columns yet -->
    <v-alert v-if="!normalizedColumns.length" type="info" variant="tonal" density="compact">
      {{ $t('referenceData.customTabs.noColumns') }}
    </v-alert>

    <!-- Table -->
    <div v-else class="custom-tab-table-wrapper">
      <table class="custom-tab-table">
        <thead>
          <tr>
            <th v-for="col in normalizedColumns" :key="col.name" class="col-header">
              <div class="d-flex align-center ga-1">
                <span class="col-name">{{ col.label || col.name }}</span>
                <v-chip
                  v-if="col.type !== 'text'"
                  size="x-small"
                  variant="tonal"
                  :color="colTypeColor(col)"
                  class="ml-1"
                >
                  {{ colTypeLabel(col) }}
                </v-chip>
                <v-btn
                  :title="$t('referenceData.customTabs.renameColumn')"
                  icon="mdi-pencil-outline"
                  variant="text"
                  size="x-small"
                  density="compact"
                  @click="startRenameColumn(col.name)"
                />
                <v-btn
                  :title="$t('referenceData.customTabs.deleteColumn')"
                  icon="mdi-close"
                  variant="text"
                  size="x-small"
                  density="compact"
                  color="error"
                  @click="confirmDeleteColumn(col.name)"
                />
              </div>
            </th>
            <th style="width: 36px" />
          </tr>
        </thead>
        <tbody>
          <tr v-if="!rows.length">
            <td :colspan="normalizedColumns.length + 1" class="text-center text-medium-emphasis py-4">
              {{ $t('referenceData.customTabs.noRows') }}
            </td>
          </tr>
          <tr v-for="row in rows" :key="row.id">
            <td v-for="col in normalizedColumns" :key="col.name">
              <!-- Entity link cell -->
              <template v-if="col.type === 'entity_link'">
                <v-autocomplete
                  :model-value="row.data[col.name] ?? ''"
                  :items="entityOptions(col.entityKind ?? 'NPC')"
                  item-title="name"
                  item-value="id"
                  density="compact"
                  variant="plain"
                  hide-details
                  :placeholder="col.entityKind ?? 'NPC'"
                  style="min-width: 140px"
                  @update:model-value="updateCell(row, col.name, String($event ?? ''))"
                  @focus="ensureEntitiesLoaded(col.entityKind ?? 'NPC')"
                />
              </template>
              <!-- Number cell -->
              <template v-else-if="col.type === 'number'">
                <input
                  class="cell-input"
                  type="number"
                  :value="row.data[col.name] ?? ''"
                  @change="updateCell(row, col.name, ($event.target as HTMLInputElement).value)"
                />
              </template>
              <!-- Text cell (default) -->
              <template v-else>
                <input
                  class="cell-input"
                  :value="row.data[col.name] ?? ''"
                  @change="updateCell(row, col.name, ($event.target as HTMLInputElement).value)"
                />
              </template>
            </td>
            <td class="text-right">
              <v-btn
                :title="$t('referenceData.customTabs.deleteRow')"
                icon="mdi-delete-outline"
                variant="text"
                size="x-small"
                density="compact"
                color="error"
                @click="deleteRow(row.id)"
              />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>

  <!-- Add column dialog -->
  <v-dialog v-model="showAddCol" max-width="420" persistent>
    <v-card>
      <v-card-title>{{ $t('referenceData.customTabs.addColumn') }}</v-card-title>
      <v-card-text class="d-flex flex-column ga-3">
        <v-text-field
          v-model="newColForm.name"
          :label="$t('referenceData.customTabs.columnNamePlaceholder')"
          variant="outlined"
          autofocus
          hide-details
          @keydown.enter="applyAddColumn"
        />
        <v-select
          v-model="newColForm.type"
          :label="$t('referenceData.customTabs.columnType')"
          :items="COLUMN_TYPES"
          item-title="label"
          item-value="value"
          variant="outlined"
          hide-details
        />
        <v-select
          v-if="newColForm.type === 'entity_link'"
          v-model="newColForm.entityKind"
          :label="$t('referenceData.customTabs.entityKind')"
          :items="ENTITY_KINDS"
          item-title="label"
          item-value="value"
          variant="outlined"
          hide-details
        />
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn variant="text" @click="showAddCol = false">{{ $t('common.cancel') }}</v-btn>
        <v-btn color="primary" :disabled="!newColForm.name.trim()" @click="applyAddColumn">{{ $t('common.add') }}</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <!-- Rename column dialog -->
  <v-dialog v-model="showRenameCol" max-width="380" persistent>
    <v-card>
      <v-card-title>{{ $t('referenceData.customTabs.renameColumn') }}</v-card-title>
      <v-card-text>
        <v-text-field
          v-model="renameColValue"
          :label="$t('referenceData.customTabs.columnNamePlaceholder')"
          variant="outlined"
          autofocus
          hide-details
          @keydown.enter="applyRenameColumn"
        />
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn variant="text" @click="showRenameCol = false">{{ $t('common.cancel') }}</v-btn>
        <v-btn color="primary" :disabled="!renameColValue.trim()" @click="applyRenameColumn">{{ $t('common.save') }}</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <!-- Delete column confirm -->
  <v-dialog v-model="showDeleteCol" max-width="400">
    <v-card>
      <v-card-title>{{ $t('referenceData.customTabs.deleteColumn') }}</v-card-title>
      <v-card-text>{{ $t('referenceData.customTabs.deleteColumnConfirm', { name: deletingColName }) }}</v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn variant="text" @click="showDeleteCol = false">{{ $t('common.cancel') }}</v-btn>
        <v-btn color="error" @click="applyDeleteColumn">{{ $t('common.delete') }}</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
type ColumnType = 'text' | 'number' | 'entity_link'
type EntityKind = 'NPC' | 'Location' | 'Item' | 'Faction' | 'Lore'

interface ColumnDef {
  name: string
  label?: string  // display label (D&D 5e auto-populated tabs use key as name, label as display)
  type: ColumnType
  entityKind?: EntityKind
}

interface Row { id: number, data: Record<string, string> }

const { t } = useI18n()

const props = defineProps<{
  tabId: number
  columns: Array<ColumnDef | string>
  campaignId?: number | null
}>()
const emit = defineEmits<{
  (e: 'update:columns', cols: ColumnDef[]): void
}>()

function normalizeCol(c: ColumnDef | string): ColumnDef {
  if (typeof c === 'string') return { name: c, type: 'text' }
  const obj = c as Record<string, unknown>
  // D&D 5e auto-populated columns: { key, label, type } — use key for data lookup, label for display
  if (!obj.name && obj.key) {
    return { name: String(obj.key), label: obj.label ? String(obj.label) : undefined, type: (obj.type as ColumnType) ?? 'text' }
  }
  return { name: c.name, label: c.label, type: c.type ?? 'text', entityKind: c.entityKind }
}

const normalizedColumns = computed<ColumnDef[]>(() =>
  (props.columns ?? []).map(normalizeCol),
)

const COLUMN_TYPES = computed(() => [
  { value: 'text', label: t('referenceData.customTabs.typeText') },
  { value: 'number', label: t('referenceData.customTabs.typeNumber') },
  { value: 'entity_link', label: t('referenceData.customTabs.typeEntityLink') },
])

const ENTITY_KINDS = computed(() => [
  { value: 'NPC', label: t('nav.npcs') },
  { value: 'Location', label: t('nav.locations') },
  { value: 'Item', label: t('nav.items') },
  { value: 'Faction', label: t('nav.factions') },
  { value: 'Lore', label: t('nav.lore') },
])

function colTypeLabel(col: ColumnDef): string {
  if (col.type === 'number') return '#'
  if (col.type === 'entity_link') return col.entityKind ?? 'Entity'
  return ''
}

function colTypeColor(col: ColumnDef): string {
  if (col.type === 'number') return 'info'
  if (col.type === 'entity_link') return 'secondary'
  return 'default'
}

// ── Rows ─────────────────────────────────────────────────────────────────────
const rows = ref<Row[]>([])

async function loadRows() {
  try {
    const data = await $fetch<Row[]>(`/api/reference-tabs/${props.tabId}/rows`)
    rows.value = data
  }
  catch { rows.value = [] }
}

watch(() => props.tabId, loadRows, { immediate: true })

// ── Entity autocomplete ───────────────────────────────────────────────────────
const entityCache = ref<Record<string, Array<{ id: string, name: string }>>>({})

async function ensureEntitiesLoaded(kind: EntityKind) {
  if (entityCache.value[kind] || !props.campaignId) return
  try {
    const result = await $fetch<{ entities: Array<{ id: number, name: string }> }>('/api/import/entities', {
      query: { campaignId: props.campaignId, type: kind, limit: 500 },
    })
    entityCache.value[kind] = result.entities.map(e => ({ id: String(e.id), name: e.name }))
  }
  catch { entityCache.value[kind] = [] }
}

function entityOptions(kind: EntityKind) {
  return entityCache.value[kind] ?? []
}

// Pre-load entities for entity_link columns
watch(normalizedColumns, (cols) => {
  if (!props.campaignId) return
  for (const col of cols) {
    if (col.type === 'entity_link' && col.entityKind) {
      ensureEntitiesLoaded(col.entityKind)
    }
  }
}, { immediate: true })

// ── Add column dialog ─────────────────────────────────────────────────────────
const showAddCol = ref(false)
const newColForm = ref<{ name: string, type: ColumnType, entityKind: EntityKind }>({
  name: '',
  type: 'text',
  entityKind: 'NPC',
})

function openAddColumnDialog() {
  newColForm.value = { name: '', type: 'text', entityKind: 'NPC' }
  showAddCol.value = true
}

async function applyAddColumn() {
  const name = newColForm.value.name.trim()
  if (!name || normalizedColumns.value.some(c => c.name === name)) return
  const newCol: ColumnDef = {
    name,
    type: newColForm.value.type,
    ...(newColForm.value.type === 'entity_link' ? { entityKind: newColForm.value.entityKind } : {}),
  }
  const updated = [...normalizedColumns.value, newCol]
  await saveColumns(updated)
  showAddCol.value = false
}

// ── Rename/delete column ──────────────────────────────────────────────────────
const showRenameCol = ref(false)
const renamingColName = ref('')
const renameColValue = ref('')
const showDeleteCol = ref(false)
const deletingColName = ref('')

function startRenameColumn(col: string) {
  renamingColName.value = col
  renameColValue.value = col
  showRenameCol.value = true
}

async function applyRenameColumn() {
  const newName = renameColValue.value.trim()
  if (!newName || newName === renamingColName.value) {
    showRenameCol.value = false
    return
  }
  const updated = normalizedColumns.value.map(c =>
    c.name === renamingColName.value ? { ...c, name: newName } : c,
  )
  await Promise.all(rows.value.map((row) => {
    if (!(renamingColName.value in row.data)) return Promise.resolve()
    const { [renamingColName.value]: val, ...rest } = row.data
    return $fetch(`/api/reference-tabs/${props.tabId}/rows/${row.id}`, {
      method: 'PUT',
      body: { data: { ...rest, [newName]: val } },
    })
  }))
  await saveColumns(updated)
  await loadRows()
  showRenameCol.value = false
}

function confirmDeleteColumn(col: string) {
  deletingColName.value = col
  showDeleteCol.value = true
}

async function applyDeleteColumn() {
  const col = deletingColName.value
  const updated = normalizedColumns.value.filter(c => c.name !== col)
  await Promise.all(rows.value.map((row) => {
    if (!(col in row.data)) return Promise.resolve()
    const { [col]: _removed, ...newData } = row.data
    return $fetch(`/api/reference-tabs/${props.tabId}/rows/${row.id}`, {
      method: 'PUT',
      body: { data: newData },
    })
  }))
  await saveColumns(updated)
  await loadRows()
  showDeleteCol.value = false
}

async function saveColumns(cols: ColumnDef[]) {
  await $fetch(`/api/reference-tabs/${props.tabId}`, { method: 'PUT', body: { columns: cols } })
  emit('update:columns', cols)
}

// ── Rows CRUD ─────────────────────────────────────────────────────────────────
async function addRow() {
  const emptyData: Record<string, string> = {}
  normalizedColumns.value.forEach((c) => {
    emptyData[c.name] = ''
  })
  const row = await $fetch<Row>(`/api/reference-tabs/${props.tabId}/rows`, {
    method: 'POST',
    body: { data: emptyData },
  })
  rows.value.push(row)
}

async function updateCell(row: Row, col: string, value: string) {
  row.data[col] = value
  await $fetch(`/api/reference-tabs/${props.tabId}/rows/${row.id}`, {
    method: 'PUT',
    body: { data: row.data },
  })
}

async function deleteRow(rowId: number) {
  await $fetch(`/api/reference-tabs/${props.tabId}/rows/${rowId}`, { method: 'DELETE' })
  rows.value = rows.value.filter(r => r.id !== rowId)
}
</script>

<style scoped>
.custom-tab-table-wrapper {
  overflow-x: auto;
  border-radius: 8px;
  border: 1px solid rgba(var(--v-border-color), 0.15);
}
.custom-tab-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}
.custom-tab-table th,
.custom-tab-table td {
  border: 1px solid rgba(var(--v-border-color), 0.1);
  padding: 6px 10px;
  vertical-align: middle;
  min-width: 120px;
}
.custom-tab-table thead tr {
  background: rgba(var(--v-theme-surface-variant, 0, 0, 0), 0.06);
}
.custom-tab-table tbody tr:nth-child(odd) {
  background: rgba(var(--v-theme-on-surface), 0.02);
}
.custom-tab-table tbody tr:hover {
  background: rgba(var(--v-theme-primary), 0.05);
}
.col-header { white-space: nowrap; }
.col-name {
  font-family: 'Cinzel', Georgia, serif;
  font-weight: 600;
  font-size: 11px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--dm-accent, rgb(var(--v-theme-primary)));
}
.cell-input {
  background: transparent;
  border: 1px solid transparent;
  border-radius: 3px;
  outline: none;
  color: inherit;
  width: 100%;
  min-width: 100px;
  font-size: 13px;
  padding: 3px 5px;
  transition: border-color 0.15s, background 0.15s;
}
.cell-input:hover {
  border-color: rgba(var(--v-border-color), 0.3);
  background: rgba(var(--v-theme-on-surface), 0.03);
}
.cell-input:focus {
  border-color: var(--dm-accent, rgb(var(--v-theme-primary)));
  background: rgba(var(--v-theme-primary), 0.06);
  border-radius: 3px;
}
</style>
