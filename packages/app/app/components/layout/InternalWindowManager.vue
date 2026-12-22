<template>
  <div class="internal-window-layer" aria-live="polite">
    <section
      v-for="item in windowList"
      v-show="!item.minimized"
      :key="item.id"
      class="internal-window"
      :style="{ left: `${item.x}px`, top: `${item.y}px`, width: `${item.width}px`, height: `${item.height}px`, zIndex: item.zIndex }"
      @mousedown="focus(item.id)"
    >
      <header class="internal-window__bar" @pointerdown="startDrag($event, item.id)">
        <span class="text-title-small text-truncate">{{ item.title }}</span>
        <div class="d-flex ga-1">
          <v-btn icon="mdi-minus" size="x-small" variant="text" :aria-label="$t('common.minimize')" @click.stop="minimize(item.id)" />
          <v-btn icon="mdi-close" size="x-small" variant="text" :aria-label="$t('common.close')" @click.stop="close(item.id)" />
        </div>
      </header>
      <div class="internal-window__body">
        <DashboardEntityWindowContent v-if="item.meta?.entityKind && item.meta?.entityId" :kind="(item.meta.entityKind as string)" :entity-id="(item.meta.entityId as number)" />
        <DashboardPdfWindowContent v-else-if="item.meta?.assetKey !== undefined" :asset-key="(item.meta.assetKey as string | null)" />
        <slot v-else :name="item.resourceKey" :window="item" />
      </div>
      <div class="internal-window__resize" @pointerdown.stop="startResize($event, item.id)" />
    </section>
  </div>
</template>

<script setup lang="ts">
const { windows, focus, update, minimize, close } = useWindowManager()
// Explicit computed so v-for reacts to push() on the underlying array
const windowList = computed(() => windows.value)
let interaction: { id: string, mode: 'drag' | 'resize', x: number, y: number, originX: number, originY: number, width: number, height: number } | null = null

function startDrag(event: PointerEvent, id: string) {
  const item = windows.value.find(window => window.id === id)
  if (!item) return
  focus(id)
  interaction = { id, mode: 'drag', x: item.x, y: item.y, originX: event.clientX, originY: event.clientY, width: item.width, height: item.height }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', stop, { once: true })
}

function startResize(event: PointerEvent, id: string) {
  const item = windows.value.find(window => window.id === id)
  if (!item) return
  focus(id)
  interaction = { id, mode: 'resize', x: item.x, y: item.y, originX: event.clientX, originY: event.clientY, width: item.width, height: item.height }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', stop, { once: true })
}

function move(event: PointerEvent) {
  if (!interaction) return
  const dx = event.clientX - interaction.originX
  const dy = event.clientY - interaction.originY
  if (interaction.mode === 'drag') update(interaction.id, { x: interaction.x + dx, y: interaction.y + dy })
  else update(interaction.id, { width: interaction.width + dx, height: interaction.height + dy })
}

function stop() {
  interaction = null
  window.removeEventListener('pointermove', move)
}

function handleEsc(event: KeyboardEvent) {
  if (event.key !== 'Escape') return
  const focused = [...windows.value].sort((a, b) => b.zIndex - a.zIndex).find(w => !w.minimized)
  if (!focused) return
  event.preventDefault()
  event.stopPropagation()
  close(focused.id)
}

onMounted(() => window.addEventListener('keydown', handleEsc, { capture: true }))
onUnmounted(() => window.removeEventListener('keydown', handleEsc, { capture: true }))
</script>

<style scoped>
.internal-window-layer { position: fixed; inset: 64px 0 0 var(--dm-nav-width, 56px); pointer-events: none; z-index: 1200; }
.internal-window { position: absolute; min-width: 280px; min-height: 180px; overflow: hidden; pointer-events: auto; background: rgb(var(--v-theme-surface)); border: 1px solid rgba(var(--v-border-color), 0.35); border-radius: 14px; box-shadow: 0 18px 48px rgba(0, 0, 0, 0.28); }
.internal-window__bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 6px 8px 6px 14px; cursor: move; background: rgba(var(--v-theme-surface-variant), 0.55); }
.internal-window__body { height: calc(100% - 44px); overflow: auto; padding: 12px; }
.internal-window__resize { position: absolute; right: 0; bottom: 0; width: 16px; height: 16px; cursor: nwse-resize; }
</style>
