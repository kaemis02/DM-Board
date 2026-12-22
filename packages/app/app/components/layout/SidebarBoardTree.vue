<template>
  <div class="sidebar-board-tree">
    <v-progress-linear v-if="loading" indeterminate height="2" />
    <v-list density="compact" nav class="pa-0">
      <template v-for="item in tree" :key="item.key">
        <v-list-item
          :prepend-icon="item.kind === 'folder'
            ? (collapsed.has(item.id) ? 'mdi-folder-outline' : 'mdi-folder-open-outline')
            : 'mdi-view-dashboard-outline'"
          :title="item.name"
          :style="{ paddingInlineStart: `${8 + item.depth * 16}px` }"
          :active="item.kind === 'board' && currentBoardId === String(item.id)"
          density="compact"
          rounded="lg"
          @click="item.kind === 'board' ? navigateTo(`/dashboard/${item.id}`) : toggleFolder(item.id)"
        />
      </template>
      <v-list-item
        v-if="!loading && tree.length === 0"
        :title="$t('boards.empty')"
        prepend-icon="mdi-information-outline"
        density="compact"
        disabled
      />
    </v-list>
  </div>
</template>

<script setup lang="ts">
interface Folder { id: number, name: string, parent_id: number | null, display_order: number }
interface Board { id: number, name: string, folder_id: number | null, display_order: number, archived_at: string | null }
interface TreeItem { key: string, kind: 'folder' | 'board', id: number, name: string, depth: number, parentId: number | null }

const props = defineProps<{ currentBoardId?: string | null }>()

const campaignStore = useCampaignStore()
const campaignId = computed(() => campaignStore.activeCampaignIdNumber)

const folders = ref<Folder[]>([])
const boards = ref<Board[]>([])
const loading = ref(false)
const collapsed = ref(new Set<number>())

function toggleFolder(id: number) {
  const next = new Set(collapsed.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  collapsed.value = next
}

const tree = computed<TreeItem[]>(() => {
  const result: TreeItem[] = []
  const walk = (parentId: number | null, depth: number) => {
    const children = [
      ...folders.value.filter(f => f.parent_id === parentId).map(f => ({ key: `f${f.id}`, kind: 'folder' as const, id: f.id, name: f.name, depth, parentId, order: f.display_order })),
      ...boards.value.filter(b => b.folder_id === parentId && !b.archived_at).map(b => ({ key: `b${b.id}`, kind: 'board' as const, id: b.id, name: b.name, depth, parentId, order: b.display_order })),
    ].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name))
    for (const item of children) {
      result.push(item)
      if (item.kind === 'folder' && !collapsed.value.has(item.id)) walk(item.id, depth + 1)
    }
  }
  walk(null, 0)
  return result
})

async function load() {
  if (!campaignId.value) return
  loading.value = true
  try {
    const data = await $fetch<{ folders: Folder[], boards: Board[] }>(`/api/campaigns/${campaignId.value}/dashboard`)
    folders.value = data.folders
    boards.value = data.boards
  }
  catch { /* non-critical */ }
  finally { loading.value = false }
}

watch(campaignId, load, { immediate: true })
</script>

<style scoped>
.sidebar-board-tree {
  max-height: 40vh;
  overflow-y: auto;
}
</style>
