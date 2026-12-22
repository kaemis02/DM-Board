<template>
  <div class="collapsible-section">
    <button
      class="collapsible-section__header dm-label"
      :aria-expanded="open"
      @click="open = !open"
    >
      {{ title }}
      <v-icon :class="['collapsible-section__chevron', { 'collapsible-section__chevron--open': open }]" size="12">
        mdi-chevron-down
      </v-icon>
    </button>
    <Transition name="collapsible-section-expand">
      <div v-if="open" class="collapsible-section__content">
        <slot />
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{
  title: string
  storageKey?: string
  defaultOpen?: boolean
}>(), { defaultOpen: true })

const open = ref(props.defaultOpen)

onMounted(() => {
  if (props.storageKey) {
    try {
      const saved = localStorage.getItem(`collapsible-${props.storageKey}`)
      if (saved !== null) open.value = saved === 'true'
    }
    catch { /* ignore */ }
  }
})

watch(open, (val) => {
  if (props.storageKey) {
    try {
      localStorage.setItem(`collapsible-${props.storageKey}`, String(val))
    }
    catch { /* ignore */ }
  }
})
</script>

<style scoped>
.collapsible-section__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 8px 0 4px;
  background: none;
  border: none;
  cursor: pointer;
  color: var(--dm-text-label);
}

.collapsible-section__header:hover {
  color: var(--dm-text-secondary);
}

.collapsible-section__chevron {
  transition: transform 0.2s ease;
}

.collapsible-section__chevron--open {
  transform: rotate(180deg);
}

.collapsible-section-expand-enter-active,
.collapsible-section-expand-leave-active {
  transition: max-height 0.25s ease, opacity 0.2s ease;
  overflow: hidden;
  max-height: 1000px;
}

.collapsible-section-expand-enter-from,
.collapsible-section-expand-leave-to {
  max-height: 0;
  opacity: 0;
}
</style>
