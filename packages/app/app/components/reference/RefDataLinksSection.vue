<template>
  <div v-if="links.length" class="ref-data-links-section mt-4">
    <v-divider class="mb-3" />
    <div class="text-label mb-2 d-flex align-center ga-1">
      <v-icon size="14" color="primary">mdi-table-search</v-icon>
      {{ $t('referenceData.inverseView.title') }}
    </div>
    <div class="d-flex flex-wrap ga-2">
      <v-tooltip
        v-for="link in links"
        :key="`${link.tabId}-${link.rowId}`"
        location="top"
      >
        <template #activator="{ props: tp }">
          <v-chip
            v-bind="tp"
            size="small"
            variant="tonal"
            color="primary"
            prepend-icon="mdi-table"
            @click="navigateTo('/reference-data')"
          >
            {{ link.tabName }}
          </v-chip>
        </template>
        <div class="ref-link-tooltip">
          <div class="font-weight-bold mb-1">{{ link.tabName }}</div>
          <div v-for="(val, key) in link.rowData" :key="key" class="d-flex ga-1">
            <span class="text-medium-emphasis">{{ key }}:</span>
            <span>{{ val || '—' }}</span>
          </div>
        </div>
      </v-tooltip>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useCampaignStore } from '~/stores/campaign'

const props = defineProps<{ entityId: number }>()

const campaignStore = useCampaignStore()
const campaignId = computed(() => campaignStore.activeCampaignId)

interface LinkResult {
  tabId: number
  tabName: string
  rowId: number
  columnName: string
  rowData: Record<string, string>
}

const links = ref<LinkResult[]>([])

async function loadLinks() {
  if (!campaignId.value || !props.entityId) return
  try {
    links.value = await $fetch<LinkResult[]>('/api/reference-tabs/links', {
      query: { campaignId: campaignId.value, entityId: props.entityId },
    })
  }
  catch { links.value = [] }
}

watch([campaignId, () => props.entityId], loadLinks, { immediate: true })
</script>

<style scoped>
.text-label {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--dm-text-label);
}
.ref-link-tooltip {
  font-size: 12px;
  max-width: 260px;
}
</style>
