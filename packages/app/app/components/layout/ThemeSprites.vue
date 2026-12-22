<template>
  <div v-if="!reducedMotion && sprite" class="theme-sprites" aria-hidden="true">
    <!-- Fantasy Dark: d20 rune watermark -->
    <svg v-if="sprite === 'fantasy'" class="sprite sprite--fantasy" viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
      <polygon points="60,8 112,38 112,82 60,112 8,82 8,38" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.22" />
      <polygon points="60,22 98,44 98,76 60,98 22,76 22,44" fill="none" stroke="currentColor" stroke-width="1" opacity="0.14" />
      <text x="60" y="68" text-anchor="middle" font-size="28" font-family="serif" fill="currentColor" opacity="0.16">20</text>
    </svg>

    <!-- Fantasy Light: open scroll / parchment -->
    <svg v-else-if="sprite === 'fantasy-light'" class="sprite sprite--fantasy-light" viewBox="0 0 120 90" xmlns="http://www.w3.org/2000/svg">
      <path d="M15,10 Q10,10 10,18 L10,72 Q10,80 18,80 L102,80 Q110,80 110,72 L110,18 Q110,10 105,10 Z" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.20" />
      <line x1="25" y1="30" x2="95" y2="30" stroke="currentColor" stroke-width="1" opacity="0.14" />
      <line x1="25" y1="40" x2="95" y2="40" stroke="currentColor" stroke-width="1" opacity="0.11" />
      <line x1="25" y1="50" x2="80" y2="50" stroke="currentColor" stroke-width="1" opacity="0.11" />
      <line x1="25" y1="60" x2="70" y2="60" stroke="currentColor" stroke-width="1" opacity="0.09" />
      <circle cx="15" cy="10" r="6" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.18" />
      <circle cx="105" cy="10" r="6" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.18" />
    </svg>

  </div>
</template>

<script setup lang="ts">
import type { ThemeName } from '~/composables/themes'

const themePreference = useThemePreference()
const sprite = computed<ThemeName | null>(() => themePreference.current.value as ThemeName)

const reducedMotion = ref(false)
onMounted(() => {
  reducedMotion.value = window.matchMedia('(prefers-reduced-motion: reduce)').matches
})
</script>

<style scoped>
.theme-sprites {
  position: fixed;
  bottom: 48px;
  right: 12px;
  pointer-events: none;
  color: rgb(var(--v-theme-primary));
  z-index: 0;
}
.sprite {
  display: block;
  width: 120px;
  height: auto;
  opacity: 1;
}
.sprite--fantasy { width: 90px; }
.sprite--fantasy-light { width: 110px; }
</style>
