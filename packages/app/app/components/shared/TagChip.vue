<template>
  <v-chip
    :size="size"
    :variant="chipVariant"
    :closable="closable"
    :class="['tag-chip', { 'tag-chip--clickable': clickable }]"
    :style="chipStyle"
    @click="onClick"
    @click:close="$emit('remove')"
  >
    <span class="tag-chip__hash">#</span>{{ tag.name }}
  </v-chip>
</template>

<script setup lang="ts">
import type { Tag } from '~~/types/tag'

const props = withDefaults(defineProps<{
  tag: Tag
  size?: 'x-small' | 'small' | 'default'
  variant?: 'flat' | 'tonal' | 'outlined' | 'text' | 'elevated' | 'plain'
  closable?: boolean
  clickable?: boolean
}>(), {
  size: 'x-small',
  variant: 'tonal',
  closable: false,
  clickable: false,
})

const emit = defineEmits<{
  remove: []
  click: []
}>()

function onClick() {
  if (props.clickable) emit('click')
}

/** Convert 3/6-digit hex to [r, g, b] 0-255 */
function hexToRgb(hex: string): [number, number, number] | null {
  const h = hex.replace('#', '')
  if (h.length === 3) {
    const r = Number.parseInt((h[0]!) + (h[0]!), 16)
    const g = Number.parseInt((h[1]!) + (h[1]!), 16)
    const b = Number.parseInt((h[2]!) + (h[2]!), 16)
    return [r, g, b]
  }
  if (h.length === 6) {
    return [Number.parseInt(h.slice(0, 2), 16), Number.parseInt(h.slice(2, 4), 16), Number.parseInt(h.slice(4, 6), 16)]
  }
  return null
}

/** Relative luminance per WCAG */
function luminance([r, g, b]: [number, number, number]): number {
  const c = [r, g, b].map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!
}

const chipVariant = computed(() => props.tag.color ? 'outlined' : props.variant)

const chipStyle = computed(() => {
  const c = props.tag.color
  if (!c) return {}
  return {
    'border-color': c,
    'color': c,
    'background': `${c}18`,
  }
})
</script>

<style scoped>
.tag-chip__hash {
  opacity: 0.6;
  margin-right: 1px;
}
.tag-chip--clickable {
  cursor: pointer;
}
</style>
