<template>
  <!-- Each theme provides a particle config via THEME_AMBIENT. Nothing renders when animations are off. -->
  <template v-if="animationsEnabled">
    <SharedAmbientParticles v-if="config" :config="config" />
  </template>
</template>

<script setup lang="ts">
import { useThemePreference } from '~/composables/useThemePreference'
import { useFolderAnimationSettings } from '~/composables/useFolderAnimations'
import { THEME_AMBIENT } from '~/composables/themeAmbient'

/**
 * Picks the dashboard ambience for the active theme (#322). Shares the global
 * "Spielereien" on/off with the folder hover animations, so one toggle governs
 * all decorative motion.
 */
const { current } = useThemePreference()
const { enabled: animationsEnabled } = useFolderAnimationSettings()

const config = computed(() => THEME_AMBIENT[current.value] ?? null)
</script>
