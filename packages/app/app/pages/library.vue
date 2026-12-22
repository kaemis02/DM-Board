<template>
  <v-container>
    <!-- No campaign -->
    <div v-if="!campaignId" class="text-center py-16">
      <v-icon icon="mdi-bookshelf" size="64" class="mb-4" color="primary" />
      <h2 class="text-headline-large mb-4">{{ $t('library.noCampaign.title') }}</h2>
      <p class="text-body-large text-medium-emphasis mb-6">{{ $t('library.noCampaign.description') }}</p>
      <v-btn color="primary" size="large" to="/campaigns" prepend-icon="mdi-arrow-right">
        {{ $t('library.noCampaign.button') }}
      </v-btn>
    </div>

    <div v-else>
      <!-- Header -->
      <div class="d-flex align-center justify-space-between mb-6">
        <div>
          <div class="text-headline-large mb-1">
            <v-icon icon="mdi-bookshelf" size="36" class="mr-2" />{{ $t('library.title') }}
          </div>
          <p class="text-body-large text-medium-emphasis">{{ $t('library.subtitle') }}</p>
        </div>
        <v-btn color="primary" prepend-icon="mdi-upload" @click="openUpload">
          {{ $t('library.addManual') }}
        </v-btn>
      </div>

      <!-- Search bar -->
      <v-text-field
        v-model="search"
        :placeholder="$t('library.searchPlaceholder')"
        prepend-inner-icon="mdi-magnify"
        variant="outlined"
        density="compact"
        clearable
        class="mb-5"
        style="max-width: 420px"
      />

      <!-- Loading -->
      <div v-if="loading" class="d-flex justify-center py-12">
        <v-progress-circular indeterminate color="primary" />
      </div>

      <!-- Empty state -->
      <div v-else-if="filtered.length === 0" class="text-center py-16">
        <v-icon icon="mdi-file-pdf-box" size="64" class="mb-4" opacity="0.3" />
        <div class="text-h6 mb-2">{{ $t('library.empty') }}</div>
        <div class="text-body-2 text-medium-emphasis">{{ $t('library.emptyHint') }}</div>
      </div>

      <!-- PDF grid -->
      <div v-else class="library-grid">
        <div
          v-for="pdf in filtered"
          :key="pdf.id"
          class="lib-card"
          :style="{ '--lib-accent': coverColor(pdf.id) }"
        >
          <!-- Clickable area: cover + body -->
          <div class="lib-card__clickable" @click="openInline(pdf)">
            <!-- Cover thumbnail -->
            <div class="lib-card__cover">
              <div class="lib-card__cover-bg" />
              <img
                v-if="pdf.coverStorageKey && !thumbnailUploading.has(pdf.id)"
                :src="`/uploads/${pdf.coverStorageKey}`"
                class="lib-card__cover-img"
                alt=""
              />
              <ClientOnly v-if="!pdf.coverStorageKey || thumbnailUploading.has(pdf.id)">
                <LibraryPdfCoverThumbnail
                  :src="`/uploads/${pdf.storageKey}`"
                  :width="160"
                  :height="210"
                  class="lib-card__pdf-thumbnail"
                  @thumbnail-ready="(blob) => saveThumbnailCache(pdf, blob)"
                />
                <template #fallback>
                  <v-icon icon="mdi-file-pdf-box" size="52" class="lib-card__cover-icon" />
                </template>
              </ClientOnly>
              <div class="lib-card__cover-pages" />
            </div>

            <!-- Body -->
            <div class="lib-card__body">
              <div class="lib-card__title">{{ pdf.title }}</div>
              <div v-if="pdf.description" class="lib-card__desc text-medium-emphasis">
                {{ pdf.description }}
              </div>
              <div class="lib-card__footer">
                <div class="lib-card__tags">
                  <v-chip
                    v-for="tag in pdf.tags.slice(0, 3)"
                    :key="tag"
                    size="x-small"
                    variant="tonal"
                    class="mr-1"
                  >{{ tag }}</v-chip>
                </div>
                <span class="lib-card__size text-caption text-medium-emphasis">
                  {{ formatSize(pdf.size) }} MB
                </span>
              </div>
            </div>
          </div>

          <!-- Hover actions (sibling of clickable, not child) -->
          <div class="lib-card__actions">
            <v-btn
              icon="mdi-picture-in-picture-bottom-right"
              variant="text"
              size="small"
              :title="$t('library.openFloat')"
              @click.stop="openFloat(pdf)"
            />
            <v-btn
              icon="mdi-image-edit-outline"
              variant="text"
              size="small"
              :title="$t('library.editCover')"
              @click.stop="startEditCover(pdf)"
            />
            <v-btn
              icon="mdi-download"
              variant="text"
              size="small"
              :title="$t('library.download')"
              :href="`/uploads/${pdf.storageKey}`"
              :download="pdf.originalName"
              tag="a"
              @click.stop
            />
            <v-btn
              icon="mdi-pencil"
              variant="text"
              size="small"
              :title="$t('library.rename')"
              @click.stop="startRename(pdf)"
            />
            <v-btn
              icon="mdi-delete-outline"
              variant="text"
              size="small"
              color="error"
              :title="$t('library.delete')"
              @click.stop="confirmDelete(pdf)"
            />
          </div>
        </div>
      </div>
    </div>

    <!-- Inline PDF viewer dialog -->
    <v-dialog v-model="viewerDialog" fullscreen transition="dialog-bottom-transition">
      <v-card v-if="viewerPdf" class="lib-viewer">
        <div class="lib-viewer__bar">
          <v-btn icon="mdi-arrow-left" variant="text" @click="viewerDialog = false" />
          <span class="lib-viewer__title cinzel">{{ viewerPdf.title }}</span>
          <v-spacer />
          <v-btn
            icon="mdi-picture-in-picture-bottom-right"
            variant="text"
            :title="$t('library.openFloat')"
            @click="openFloat(viewerPdf); viewerDialog = false"
          />
          <v-btn
            icon="mdi-download"
            variant="text"
            :href="`/uploads/${viewerPdf.storageKey}`"
            :download="viewerPdf.originalName"
            tag="a"
          />
          <v-btn
            icon="mdi-delete-outline"
            variant="text"
            color="error"
            :title="$t('library.delete')"
            @click="confirmDelete(viewerPdf); viewerDialog = false"
          />
        </div>
        <iframe
          :src="`/uploads/${viewerPdf.storageKey}`"
          class="lib-viewer__frame"
          frameborder="0"
        />
      </v-card>
    </v-dialog>

    <!-- Upload dialog -->
    <v-dialog v-model="uploadDialog" max-width="480" persistent>
      <v-card>
        <v-card-title class="cinzel pt-5 pl-6">{{ $t('library.addManual') }}</v-card-title>
        <v-card-text>
          <v-text-field
            v-model="form.title"
            :label="$t('library.uploadTitle')"
            variant="outlined"
            density="compact"
            class="mb-3"
            :error-messages="form.titleError"
          />
          <v-textarea
            v-model="form.description"
            :label="$t('library.uploadDescription')"
            variant="outlined"
            density="compact"
            rows="2"
            auto-grow
            class="mb-3"
          />
          <v-text-field
            v-model="form.tagsRaw"
            :label="$t('library.uploadTags')"
            variant="outlined"
            density="compact"
            class="mb-4"
          />
          <div class="pdf-drop-zone" :class="{ 'pdf-drop-zone--active': dragging }" @click="pdfInput?.click()" @dragover.prevent="dragging = true" @dragleave.prevent="dragging = false" @drop.prevent="onFileDrop">
            <v-icon icon="mdi-file-pdf-box" size="40" color="error" class="mb-2" />
            <div v-if="form.file" class="text-body-2">{{ form.file.name }}</div>
            <div v-else class="text-body-2 text-medium-emphasis">Click or drag PDF here</div>
          </div>
          <input ref="pdfInput" type="file" accept="application/pdf" hidden @change="onFileSelect" />
  <input ref="coverInput" type="file" accept="image/*" hidden @change="onCoverSelect" />
        </v-card-text>
        <v-card-actions class="pb-4 pr-4">
          <v-spacer />
          <v-btn variant="text" @click="closeUpload">{{ $t('library.cancel') }}</v-btn>
          <v-btn
            color="primary"
            variant="tonal"
            :loading="uploading"
            :disabled="!form.file || !form.title.trim()"
            @click="doUpload"
          >{{ $t('library.upload') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Rename dialog -->
    <v-dialog v-model="renameDialog" max-width="400">
      <v-card>
        <v-card-title class="cinzel pt-5 pl-6">{{ $t('library.renameTitle') }}</v-card-title>
        <v-card-text>
          <v-text-field
            v-model="renameValue"
            :label="$t('library.uploadTitle')"
            variant="outlined"
            density="compact"
            autofocus
            @keydown.enter="doRename"
          />
        </v-card-text>
        <v-card-actions class="pb-4 pr-4">
          <v-spacer />
          <v-btn variant="text" @click="renameDialog = false">{{ $t('library.cancel') }}</v-btn>
          <v-btn color="primary" variant="tonal" :disabled="!renameValue.trim()" @click="doRename">{{ $t('library.rename') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Delete confirm dialog -->
    <v-dialog v-model="deleteDialog" max-width="400">
      <v-card>
        <v-card-text class="pt-6">
          <p>{{ $t('library.deleteConfirm', { title: deleteTarget?.title ?? '' }) }}</p>
        </v-card-text>
        <v-card-actions class="pb-4 pr-4">
          <v-spacer />
          <v-btn variant="text" @click="deleteDialog = false">{{ $t('library.cancel') }}</v-btn>
          <v-btn color="error" variant="tonal" :loading="deleting" @click="doDelete">{{ $t('library.delete') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

  </v-container>
</template>

<script setup lang="ts">
const { t } = useI18n()
const campaignStore = useCampaignStore()
const campaignId = computed(() => campaignStore.activeCampaignId)
const windowManager = useWindowManager()

const search = ref('')
const loading = ref(false)
const uploading = ref(false)
const deleting = ref(false)
const uploadDialog = ref(false)
const renameDialog = ref(false)
const deleteDialog = ref(false)
const viewerDialog = ref(false)
const viewerPdf = ref<LibraryPdf | null>(null)
const dragging = ref(false)
const pdfInput = ref<HTMLInputElement | null>(null)

interface LibraryPdf {
  id: number
  title: string
  description: string | null
  tags: string[]
  storageKey: string
  originalName: string
  mimeType: string
  size: number
  createdAt: string
  coverStorageKey?: string | null
}

const pdfs = ref<LibraryPdf[]>([])
const renameTarget = ref<LibraryPdf | null>(null)
const renameValue = ref('')
const deleteTarget = ref<LibraryPdf | null>(null)
const coverInput = ref<HTMLInputElement | null>(null)
const coverTarget = ref<LibraryPdf | null>(null)
const coverUploading = ref(false)

const form = reactive({
  title: '',
  description: '',
  tagsRaw: '',
  file: null as File | null,
  titleError: '',
})

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  if (!q) return pdfs.value
  return pdfs.value.filter(p =>
    p.title.toLowerCase().includes(q) ||
    (p.description ?? '').toLowerCase().includes(q) ||
    p.tags.some(tag => tag.toLowerCase().includes(q)),
  )
})

// Generate a stable accent color per PDF based on its id
const COVER_COLORS = ['#8b4a2c', '#2c5f8b', '#3a7a4a', '#6b3a8b', '#7a4a2c', '#2c6b6b', '#8b6b2c']
function coverColor(id: number): string {
  return COVER_COLORS[id % COVER_COLORS.length]!
}

async function load() {
  if (!campaignId.value) return
  loading.value = true
  try {
    pdfs.value = await $fetch<LibraryPdf[]>('/api/library', { query: { campaignId: campaignId.value } })
  }
  finally { loading.value = false }
}

onMounted(load)

function formatSize(bytes: number) {
  return (bytes / 1_048_576).toFixed(1)
}

function openUpload() {
  form.title = ''
  form.description = ''
  form.tagsRaw = ''
  form.file = null
  form.titleError = ''
  uploadDialog.value = true
}

function closeUpload() {
  uploadDialog.value = false
}

function onFileSelect(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  form.file = file
  if (!form.title.trim()) form.title = file.name.replace(/\.pdf$/i, '')
}

function onFileDrop(event: DragEvent) {
  dragging.value = false
  const file = event.dataTransfer?.files?.[0]
  if (!file || file.type !== 'application/pdf') return
  form.file = file
  if (!form.title.trim()) form.title = file.name.replace(/\.pdf$/i, '')
}

async function doUpload() {
  if (!form.file || !form.title.trim() || !campaignId.value) return
  uploading.value = true
  try {
    const data = new FormData()
    data.append('file', form.file)
    const asset = await $fetch<{ id: number; storage_key: string; size: number }>(`/api/campaigns/${campaignId.value}/dashboard/assets`, { method: 'POST', body: data })

    const tags = form.tagsRaw.split(',').map(s => s.trim()).filter(Boolean)
    const record = await $fetch<LibraryPdf>('/api/library', {
      method: 'POST',
      query: { campaignId: campaignId.value },
      body: { title: form.title.trim(), assetId: asset.id, description: form.description.trim() || null, tags },
    })
    pdfs.value.unshift(record)
    closeUpload()
  }
  catch { /* ignore */ }
  finally { uploading.value = false }
}

function startRename(pdf: LibraryPdf) {
  renameTarget.value = pdf
  renameValue.value = pdf.title
  renameDialog.value = true
}

async function doRename() {
  if (!renameTarget.value || !renameValue.value.trim() || !campaignId.value) return
  await $fetch(`/api/library/${renameTarget.value.id}`, {
    method: 'PATCH',
    query: { campaignId: campaignId.value },
    body: { title: renameValue.value.trim() },
  })
  const idx = pdfs.value.findIndex(p => p.id === renameTarget.value!.id)
  if (idx !== -1) pdfs.value[idx]!.title = renameValue.value.trim()
  renameDialog.value = false
}

function confirmDelete(pdf: LibraryPdf) {
  deleteTarget.value = pdf
  deleteDialog.value = true
}

async function doDelete() {
  if (!deleteTarget.value || !campaignId.value) return
  deleting.value = true
  try {
    await $fetch(`/api/library/${deleteTarget.value.id}`, {
      method: 'DELETE',
      query: { campaignId: campaignId.value },
    })
    pdfs.value = pdfs.value.filter(p => p.id !== deleteTarget.value!.id)
    if (viewerPdf.value?.id === deleteTarget.value!.id) viewerPdf.value = null
    deleteDialog.value = false
  }
  finally { deleting.value = false }
}

function startEditCover(pdf: LibraryPdf) {
  coverTarget.value = pdf
  coverInput.value?.click()
}

async function onCoverSelect(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file || !coverTarget.value || !campaignId.value) return
  coverUploading.value = true
  try {
    const data = new FormData()
    data.append('file', file)
    const asset = await $fetch<{ id: number; storage_key: string }>(`/api/campaigns/${campaignId.value}/dashboard/assets`, { method: 'POST', body: data })
    await $fetch(`/api/library/${coverTarget.value.id}`, {
      method: 'PATCH',
      query: { campaignId: campaignId.value },
      body: { coverAssetId: asset.id },
    })
    const idx = pdfs.value.findIndex(p => p.id === coverTarget.value!.id)
    if (idx !== -1) pdfs.value[idx]!.coverStorageKey = asset.storage_key
  }
  catch { /* ignore */ }
  finally {
    coverUploading.value = false
    if (coverInput.value) coverInput.value.value = ''
  }
}

const thumbnailUploading = reactive(new Set<number>())

async function saveThumbnailCache(pdf: LibraryPdf, blob: Blob) {
  // Skip if another request is already in flight for this pdf or it already has a cached cover
  if (!campaignId.value || pdf.coverStorageKey || thumbnailUploading.has(pdf.id)) return
  thumbnailUploading.add(pdf.id)
  const idx = pdfs.value.findIndex(p => p.id === pdf.id)
  try {
    const data = new FormData()
    data.append('file', blob, `lib-cover-${pdf.id}.webp`)
    const asset = await $fetch<{ id: number; storage_key: string }>(`/api/campaigns/${campaignId.value}/dashboard/assets`, { method: 'POST', body: data })
    await $fetch(`/api/library/${pdf.id}`, {
      method: 'PATCH',
      query: { campaignId: campaignId.value },
      body: { coverAssetId: asset.id },
    })
    if (idx !== -1) pdfs.value[idx]!.coverStorageKey = asset.storage_key
  }
  catch { /* non-fatal — thumbnail stays rendered via pdfjs, retry on next visit */ }
  finally { thumbnailUploading.delete(pdf.id) }
}

function openInline(pdf: LibraryPdf) {
  viewerPdf.value = pdf
  viewerDialog.value = true
}

function openFloat(pdf: LibraryPdf) {
  windowManager.open({
    id: `lib-pdf-${pdf.id}`,
    resourceKey: `lib-pdf-${pdf.id}`,
    title: pdf.title,
    x: 80,
    y: 60,
    width: 860,
    height: 700,
    meta: { assetKey: pdf.storageKey },
  })
}

useHead({ title: t('library.title') })
</script>

<style scoped>
/* ── Grid ──────────────────────────────────────────────── */
.library-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 20px;
}

/* ── Card ──────────────────────────────────────────────── */
.lib-card {
  position: relative;
  border-radius: 8px;
  overflow: hidden;
  background: var(--dm-glass-bg, rgba(23,20,20,0.86));
  border: 1px solid var(--dm-glass-border, rgba(198,154,80,0.22));
  transition: transform 0.18s, box-shadow 0.18s;
  display: flex;
  flex-direction: column;
}

.lib-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 28px rgba(0,0,0,0.45);
}

.lib-card__clickable {
  cursor: pointer;
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
}

/* Cover — A4 portrait aspect ratio (1:1.414) */
.lib-card__cover {
  position: relative;
  aspect-ratio: 1 / 1.414;
  overflow: hidden;
  background: var(--lib-accent, #2c5f8b);
  flex-shrink: 0;
}
.lib-card__pdf-thumbnail {
  position: absolute;
  inset: 0;
  z-index: 1;
  width: 100% !important;
  height: 100% !important;
}
.lib-card__cover-img {
  position: absolute;
  inset: 0;
  z-index: 1;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.lib-card__cover-bg {
  position: absolute;
  inset: 0;
  background: var(--lib-accent, #2c5f8b);
  opacity: 0.9;
}

.lib-card__cover-bg::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(135deg, transparent 30%, rgba(0,0,0,0.5) 100%);
}

/* Decorative page lines on right edge */
.lib-card__cover-pages {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: 10px;
  background: repeating-linear-gradient(
    to bottom,
    rgba(255,255,255,0.08) 0px,
    rgba(255,255,255,0.08) 2px,
    transparent 2px,
    transparent 6px
  );
}

.lib-card__cover-icon {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  opacity: 0.9;
  color: rgba(255,255,255,0.90) !important;
  filter: drop-shadow(0 2px 6px rgba(0,0,0,0.5));
}

/* Body */
.lib-card__body {
  padding: 12px 14px 14px;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-height: 0;
}

.lib-card__title {
  font-family: var(--dm-font-brand, 'Cinzel', Georgia);
  font-size: 0.88rem;
  font-weight: 600;
  color: var(--dm-text-primary);
  line-height: 1.3;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.lib-card__desc {
  font-size: 0.75rem;
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.lib-card__footer {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: auto;
}

.lib-card__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
  flex: 1;
}

.lib-card__size {
  font-size: 0.72rem;
  opacity: 0.65;
  flex-shrink: 0;
}

/* Hover actions */
.lib-card__actions {
  position: absolute;
  top: 6px;
  right: 6px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  opacity: 1;
  transition: opacity 0.15s;
  background: rgba(0,0,0,0.55);
  border-radius: 6px;
  padding: 2px;
}

.lib-card:hover .lib-card__actions {
  opacity: 1;
}

/* ── Fullscreen viewer ─────────────────────────────────── */
.lib-viewer {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: var(--dm-bg-base, #17151A);
}

.lib-viewer__bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  border-bottom: 1px solid var(--dm-glass-border, rgba(198,154,80,0.2));
  flex-shrink: 0;
  background: var(--dm-bg-surface, #1a1a2e);
}

.lib-viewer__title {
  font-size: 1rem;
  font-weight: 600;
  color: var(--dm-text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lib-viewer__frame {
  flex: 1;
  width: 100%;
  min-height: 0;
  display: block;
  background: #fff;
}

/* ── Upload drop zone ──────────────────────────────────── */
.pdf-drop-zone {
  border: 2px dashed var(--dm-accent-dim, rgba(198,154,80,0.30));
  border-radius: 8px;
  padding: 24px;
  text-align: center;
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s;
}

.pdf-drop-zone:hover,
.pdf-drop-zone--active {
  border-color: var(--dm-accent, #C69A50);
  background: var(--dm-accent-dim, rgba(198,154,80,0.06));
}

.cinzel {
  font-family: var(--dm-font-brand, 'Cinzel', Georgia) !important;
}
</style>
