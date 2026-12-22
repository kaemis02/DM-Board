<template>
  <v-dialog v-model="open" max-width="620">
    <v-card>
      <v-card-title class="d-flex align-center justify-space-between">
        <span>{{ $t('stats.layout.title') }}</span>
        <v-btn icon="mdi-close" variant="text" @click="open = false" />
      </v-card-title>
      <v-card-text>
        <p class="text-body-medium text-medium-emphasis mb-4">{{ $t('stats.layout.hint') }}</p>
        <div v-for="(item, index) in draft" :key="item.id" class="layout-row mb-3" :class="{ 'opacity-50': !item.visible }">
          <v-icon :icon="widgetIcons[item.id] || 'mdi-widgets-outline'" class="mr-2" color="medium-emphasis" />
          <div class="flex-grow-1">
            <div class="d-flex align-center justify-space-between mb-1">
              <span class="font-weight-medium">{{ $t(`stats.widgets.${item.id}`) }}</span>
              <v-switch v-model="item.visible" color="primary" density="compact" hide-details />
            </div>
            <div v-if="item.visible" class="d-flex align-center ga-2">
              <span class="text-caption text-medium-emphasis" style="min-width: 40px">{{ $t('stats.layout.width') }}</span>
              <v-btn-toggle v-model="item.cols" mandatory density="compact" color="primary" variant="outlined" class="size-toggle">
                <v-btn :value="3" size="x-small">S</v-btn>
                <v-btn :value="6" size="x-small">M</v-btn>
                <v-btn :value="9" size="x-small">L</v-btn>
                <v-btn :value="12" size="x-small">{{ $t('stats.layout.sizeFullAbbr') }}</v-btn>
              </v-btn-toggle>
            </div>
          </div>
          <div class="d-flex flex-column">
            <v-btn icon="mdi-chevron-up" size="x-small" variant="text" :disabled="index === 0" @click="move(index, -1)" />
            <v-btn icon="mdi-chevron-down" size="x-small" variant="text" :disabled="index === draft.length - 1" @click="move(index, 1)" />
          </div>
        </div>
      </v-card-text>
      <v-card-actions>
        <v-btn variant="text" @click="reset">{{ $t('stats.layout.reset') }}</v-btn>
        <v-spacer />
        <v-btn variant="text" @click="open = false">{{ $t('common.cancel') }}</v-btn>
        <v-btn color="primary" @click="save">{{ $t('common.save') }}</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import type { StatsWidgetLayout } from '~/composables/useStatsLayout'

const props = defineProps<{ modelValue: boolean, layout: StatsWidgetLayout[], defaults: StatsWidgetLayout[] }>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean], 'save': [layout: StatsWidgetLayout[]], 'reset': [] }>()
const open = computed({ get: () => props.modelValue, set: value => emit('update:modelValue', value) })
const draft = ref<StatsWidgetLayout[]>([])
const widgetIcons: Record<string, string> = { 'next-session': 'mdi-calendar-star', 'summary': 'mdi-chart-box-outline', 'calendar': 'mdi-calendar', 'notes': 'mdi-notebook-outline', 'pinned': 'mdi-pin-outline', 'tools': 'mdi-tools' }

watch(() => props.modelValue, (visible) => {
  if (visible) draft.value = props.layout.map(item => ({ ...item }))
})
function move(index: number, delta: number) {
  const next = index + delta
  if (next < 0 || next >= draft.value.length) return
  const [item] = draft.value.splice(index, 1)
  if (!item) return
  draft.value.splice(next, 0, item)
}
function save() {
  emit('save', draft.value.map(item => ({ ...item })))
  open.value = false
}
function reset() {
  draft.value = props.defaults.map(item => ({ ...item }))
  emit('reset')
}
</script>

<style scoped>
.layout-row { display: flex; align-items: flex-start; gap: 8px; }
.size-toggle { height: 24px; }
</style>
