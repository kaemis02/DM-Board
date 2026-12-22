<template>
  <div class="pdf-window">
    <div v-if="!assetKey" class="pdf-window__empty">{{ $t('boards.pdfNoFile') }}</div>
    <object
      v-else
      class="pdf-window__viewer"
      :data="`/uploads/${assetKey}#toolbar=1`"
      type="application/pdf"
    >
      <div class="pdf-window__fallback">
        <v-icon size="40">mdi-file-pdf-box</v-icon>
        <p class="mt-2">{{ $t('boards.pdfFallback') }}</p>
        <v-btn variant="tonal" size="small" :href="`/uploads/${assetKey}`" target="_blank" prepend-icon="mdi-open-in-new">
          {{ $t('boards.pdfOpenExternal') }}
        </v-btn>
      </div>
    </object>
  </div>
</template>

<script setup lang="ts">
defineProps<{ assetKey: string | null }>()
</script>

<style scoped>
.pdf-window { height: 100%; display: flex; flex-direction: column; }
.pdf-window__viewer { flex: 1; width: 100%; border: none; min-height: 300px; }
.pdf-window__empty,
.pdf-window__fallback { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; padding: 24px; color: rgba(var(--v-theme-on-surface), 0.5); }
</style>
