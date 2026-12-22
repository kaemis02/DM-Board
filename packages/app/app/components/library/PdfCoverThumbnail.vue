<template>
  <div class="pdf-cover-thumbnail" :style="{ width: `${width}px`, height: `${height}px` }">
    <canvas v-if="rendered" ref="canvasEl" class="pdf-cover-canvas" />
    <div v-else class="pdf-cover-fallback">
      <v-icon icon="mdi-file-pdf-box" :size="Math.min(width, height) * 0.45" color="rgba(255,255,255,0.7)" />
    </div>
  </div>
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{
  src: string
  width?: number
  height?: number
}>(), {
  width: 160,
  height: 210,
})

const emit = defineEmits<{ 'thumbnail-ready': [blob: Blob] }>()

const canvasEl = ref<HTMLCanvasElement | null>(null)
const rendered = ref(false)

onMounted(async () => {
  if (!import.meta.client) return
  try {
    const pdfjsLib = await import('pdfjs-dist')
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`
    const doc = await pdfjsLib.getDocument({ url: props.src, disableStream: true }).promise
    const page = await doc.getPage(1)
    const viewport = page.getViewport({ scale: 1 })
    const scale = Math.min(props.width / viewport.width, props.height / viewport.height)
    const scaled = page.getViewport({ scale })

    rendered.value = true
    await nextTick()

    if (!canvasEl.value) return
    const ctx = canvasEl.value.getContext('2d')
    if (!ctx) return
    canvasEl.value.width = scaled.width
    canvasEl.value.height = scaled.height
    await page.render({ canvasContext: ctx, viewport: scaled }).promise
    doc.destroy()

    // Emit the rendered canvas as a blob so the parent can persist it
    canvasEl.value.toBlob((blob) => {
      if (blob) emit('thumbnail-ready', blob)
    }, 'image/webp', 0.85)
  }
  catch {
    rendered.value = false
  }
})
</script>

<style scoped>
.pdf-cover-thumbnail {
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.2);
}
.pdf-cover-canvas {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.pdf-cover-fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
}
</style>
