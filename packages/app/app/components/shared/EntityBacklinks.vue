<template>
  <div v-if="backlinks.length > 0" class="mt-3">
    <div class="text-caption text-disabled text-uppercase mb-1">{{ $t('common.usedInBoards') }}</div>
    <div class="d-flex flex-wrap ga-1">
      <v-chip
        v-for="link in backlinks"
        :key="link.tileId"
        size="small"
        variant="tonal"
        color="primary"
        prepend-icon="mdi-view-dashboard-outline"
        :to="`/dashboard/${link.boardUuid}`"
        link
      >
        {{ link.boardName }}
      </v-chip>
    </div>
  </div>
</template>

<script setup lang="ts">
interface Backlink {
  tileId: number
  tileUuid: string | null
  kind: string
  boardId: number
  boardUuid: string | null
  boardName: string
}

const props = defineProps<{ entityId: number | null }>()

const backlinks = ref<Backlink[]>([])

watch(() => props.entityId, async (id) => {
  if (!id) {
    backlinks.value = []
    return
  }
  try {
    backlinks.value = await $fetch<Backlink[]>(`/api/entities/${id}/backlinks`)
  }
  catch {
    backlinks.value = []
  }
}, { immediate: true })
</script>
