<!-- eslint-disable vue/no-v-html -->
<template>
  <div class="entity-documents">
    <!-- READ-ONLY PREVIEW (view dialogs: show rendered markdown without editor) -->
    <div v-if="viewingDocumentReadonly">
      <div class="d-flex align-center mb-4">
        <v-btn variant="text" prepend-icon="mdi-arrow-left" @click="viewingDocumentReadonly = null">
          {{ $t('common.back') }}
        </v-btn>
        <span class="ml-2 text-body-medium font-weight-medium">{{ viewingDocumentReadonly.title }}</span>
      </div>
      <ClientOnly>
        <MdPreview
          :model-value="viewingDocumentReadonly.content || ''"
          :language="currentLocale"
          :theme="editorTheme"
          :sanitize="sanitizeHtml"
        />
      </ClientOnly>
    </div>

    <!-- LIST -->
    <div v-else-if="!isEditing">
      <div class="d-flex justify-space-between align-center mb-4">
        <v-text-field
          v-model="searchQuery"
          :placeholder="$t('documents.searchPlaceholder')"
          prepend-inner-icon="mdi-magnify"
          variant="outlined"
          density="compact"
          hide-details
          clearable
          class="flex-grow-1 mr-2"
        />
        <div v-if="!props.readonly" class="d-flex" style="gap: 8px">
          <v-btn color="primary" prepend-icon="mdi-plus" @click="startCreating">
            {{ $t('documents.create') }}
          </v-btn>
          <v-btn
            v-if="props.entityType"
            color="secondary"
            prepend-icon="mdi-image-plus"
            :loading="uploadingEntityImage"
            @click="triggerEntityImageUpload"
          >
            {{ $t('common.uploadImage') }}
          </v-btn>
          <input
            ref="entityImageFileInput"
            type="file"
            accept="image/png,image/jpeg,image/jpg,image/webp,image/gif"
            multiple
            style="display: none"
            @change="handleEntityImageUpload"
          />
          <v-btn
            color="secondary"
            prepend-icon="mdi-file-pdf-box"
            :loading="uploadingPdf"
            @click="triggerPdfUpload"
          >
            {{ $t('documents.uploadPdf') }}
          </v-btn>
          <input
            ref="pdfFileInput"
            type="file"
            accept="application/pdf"
            style="display: none"
            @change="handlePdfUpload"
          />
        </div>
      </div>

      <v-list v-if="filteredDocuments.length > 0 || displayImages.length > 0">
        <!-- Images shown inline before text documents -->
        <v-list-item
          v-for="img in displayImages"
          :key="`img-${img.id}`"
          class="mb-2"
          style="cursor: pointer"
          @click="openImage(img)"
        >
          <template #prepend>
            <v-avatar rounded="sm" size="48">
              <v-img :src="`/uploads/${img.image_url}`" cover />
            </v-avatar>
          </template>
          <v-list-item-title>{{ img.image_url.split('/').pop() }}</v-list-item-title>
          <v-list-item-subtitle>{{ $t('common.image') }}</v-list-item-subtitle>
          <template v-if="!props.readonly && props.entityType" #append>
            <v-btn
              icon="mdi-delete"
              variant="text"
              size="small"
              color="error"
              @click.stop="deleteEntityImage(img.id)"
            >
              <v-icon>mdi-delete</v-icon>
              <v-tooltip activator="parent" location="bottom">{{ $t('common.delete') }}</v-tooltip>
            </v-btn>
          </template>
        </v-list-item>

        <v-list-item v-for="doc in filteredDocuments" :key="doc.id" @click="openDocument(doc)">
          <template #prepend>
            <v-icon :icon="doc.file_type === 'pdf' ? 'mdi-file-pdf-box' : 'mdi-file-document'" class="mr-2" />
          </template>

          <v-list-item-title>{{ doc.title }}</v-list-item-title>
          <v-list-item-subtitle>
            {{ formatDate(doc.date) }} • {{ $t('documents.lastUpdated') }}:
            {{ formatDate(doc.updated_at) }}
            <v-chip v-if="doc.file_type === 'pdf'" size="x-small" color="error" class="ml-2">PDF</v-chip>
          </v-list-item-subtitle>

          <template #append>
            <div class="d-flex ga-1">
              <!-- PDF Actions: Preview + Download -->
              <template v-if="doc.file_type === 'pdf'">
                <v-btn
                  icon="mdi-eye"
                  variant="text"
                  size="small"
                  @click.stop="previewPdf(doc)"
                >
                  <v-icon>mdi-eye</v-icon>
                  <v-tooltip activator="parent" location="bottom">
                    {{ $t('documents.previewPdf') }}
                  </v-tooltip>
                </v-btn>
                <v-btn
                  icon="mdi-download"
                  variant="text"
                  size="small"
                  @click.stop="downloadPdf(doc)"
                >
                  <v-icon>mdi-download</v-icon>
                  <v-tooltip activator="parent" location="bottom">
                    {{ $t('common.download') }}
                  </v-tooltip>
                </v-btn>
              </template>
              <!-- Markdown Actions: Edit -->
              <v-btn
                v-else
                icon="mdi-pencil"
                variant="text"
                size="small"
                @click.stop="editDocument(doc)"
              >
                <v-icon>mdi-pencil</v-icon>
                <v-tooltip activator="parent" location="bottom">
                  {{ $t('common.edit') }}
                </v-tooltip>
              </v-btn>
              <!-- Delete (both types) -->
              <v-btn
                icon="mdi-delete"
                variant="text"
                size="small"
                color="error"
                @click.stop="confirmDeleteDocument(doc)"
              >
                <v-icon>mdi-delete</v-icon>
                <v-tooltip activator="parent" location="bottom">
                  {{ $t('common.delete') }}
                </v-tooltip>
              </v-btn>
            </div>
          </template>
        </v-list-item>
      </v-list>

      <v-empty-state
        v-else
        icon="mdi-file-document"
        :title="$t('documents.empty')"
        :text="$t('documents.emptyText')"
      >
        <template v-if="!props.readonly" #actions>
          <v-btn color="primary" prepend-icon="mdi-plus" @click="startCreating">
            {{ $t('documents.create') }}
          </v-btn>
        </template>
      </v-empty-state>
    </div>

    <!-- EDITOR -->
    <div v-else-if="isEditing">
      <div class="d-flex justify-space-between align-center mb-4">
        <v-btn variant="text" prepend-icon="mdi-arrow-left" @click="cancelEditing">
          {{ $t('common.back') }}
        </v-btn>
      </div>

      <v-text-field
        v-model.trim="documentForm.title"
        :label="$t('documents.titleField')"
        :placeholder="$t('documents.titlePlaceholder')"
        :rules="[(v) => !!v || $t('documents.titleRequired')]"
        variant="outlined"
        class="mb-4"
      />

      <v-text-field
        v-model="documentForm.date"
        :label="$t('documents.dateField')"
        :rules="[(v) => !!v || $t('documents.dateRequired')]"
        type="date"
        variant="outlined"
        class="mb-4"
      />

      <div class="position-relative">
        <v-overlay
          :model-value="uploadingImage"
          contained
          persistent
          class="align-center justify-center"
          scrim="surface"
          opacity="0.9"
        >
          <div class="text-center">
            <v-progress-circular indeterminate size="64" color="primary" />
            <div class="text-headline-small mt-4">{{ $t('common.uploading') }}</div>
          </div>
        </v-overlay>

        <EntityMarkdownEditor
          ref="editorRef"
          v-model="documentForm.content"
          :placeholder="$t('documents.contentPlaceholder')"
          :entity-id="props.entityId"
          height="420px"
          show-image-gallery-button
          @open-image-gallery="openImageGallery"
          @upload-image="handleImageUpload"
        />
      </div>

      <div class="d-flex justify-end ga-2 mt-4">
        <v-btn variant="text" @click="cancelEditing">
          {{ $t('common.cancel') }}
        </v-btn>
        <v-btn color="primary" :loading="saving" :disabled="!canSave" @click="saveDocument">
          {{ $t('common.save') }}
        </v-btn>
      </div>
    </div>

    <!-- IMAGE GALLERY -->
    <v-dialog v-model="showImageGallery" max-width="1200" scrollable>
      <v-card>
        <v-card-title class="d-flex align-center">
          <v-icon icon="mdi-image-multiple" class="mr-2" />
          Bild-Galerie
        </v-card-title>
        <v-card-text style="max-height: 600px">
          <v-row v-if="galleryImages.length > 0">
            <v-col v-for="image in galleryImages" :key="image" cols="6" sm="4" md="3">
              <v-card hover class="image-card" @click="insertImageFromGallery(image)">
                <v-img :src="`/pictures/${image}`" aspect-ratio="1" cover class="cursor-pointer" />
              </v-card>
            </v-col>
          </v-row>
          <v-empty-state
            v-else
            icon="mdi-image-off"
            title="Keine Bilder"
            text="Es wurden noch keine Bilder hochgeladen"
          />
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="showImageGallery = false">Schließen</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- PDF PREVIEW DIALOG -->
    <v-dialog v-model="showPdfPreview" max-width="1200" scrollable>
      <v-card>
        <v-card-title class="d-flex align-center">
          <v-icon icon="mdi-file-pdf-box" class="mr-2" />
          {{ viewingPdf?.title }}
          <v-spacer />
          <v-btn icon="mdi-close" variant="text" @click="showPdfPreview = false" />
        </v-card-title>
        <v-divider />
        <v-card-text style="height: 80vh; overflow-y: auto">
          <ClientOnly>
            <VuePdfEmbed
              v-if="viewingPdf?.file_path"
              :source="`/documents/${viewingPdf.file_path}`"
              class="pdf-viewer"
            />
          </ClientOnly>
        </v-card-text>
        <v-divider />
        <v-card-actions>
          <v-spacer />
          <v-btn
            prepend-icon="mdi-download"
            color="primary"
            variant="text"
            @click="downloadPdf(viewingPdf!)"
          >
            {{ $t('common.download') }}
          </v-btn>
          <v-btn variant="text" @click="showPdfPreview = false">
            {{ $t('common.close') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- DELETE CONFIRM -->
    <UiDeleteConfirmDialog
      v-model="showDeleteDialog"
      :title="$t('documents.deleteTitle')"
      :message="$t('documents.deleteConfirm')"
      :loading="deleting"
      @confirm="deleteDocument"
      @cancel="showDeleteDialog = false"
    />

  </div>
</template>

<script setup lang="ts">
import { MdPreview } from 'md-editor-v3'
import 'md-editor-v3/lib/preview.css'
import EntityMarkdownEditor from './EntityMarkdownEditor.vue'
import { useTabDirtyState } from '~/composables/useDialogDirtyState'
import { useTheme } from 'vuetify'

// Lazy import VuePdfEmbed to avoid SSR issues
const VuePdfEmbed = defineAsyncComponent(() => import('vue-pdf-embed'))

interface Document {
  id: number
  entity_id: number
  title: string
  content: string
  date: string
  sort_order: number
  created_at: string
  updated_at: string
  file_path?: string
  file_type?: 'markdown' | 'pdf'
}

interface ImageFile {
  id: number
  image_url: string
  is_primary?: boolean
  caption?: string | null
  created_at?: string
}

interface Props {
  entityId: number
  readonly?: boolean
  images?: ImageFile[]
  entityType?: string
}

const props = withDefaults(defineProps<Props>(), {
  readonly: false,
  images: () => [],
  entityType: undefined,
})

// Emit events for parent to react to changes
const emit = defineEmits<{
  changed: []
}>()

const { t } = useI18n()
const { locale } = useI18n()
const { showUploadError, showDownloadError } = useErrorHandler()
const entitiesStore = useEntitiesStore()
const campaignStore = useCampaignStore()
const vuetifyTheme = useTheme()

const currentLocale = computed(() => (locale.value === 'es' ? 'es-ES' : 'en-US'))
const editorTheme = computed<'light' | 'dark'>(() =>
  vuetifyTheme.global.current.value.dark ? 'dark' : 'light',
)

function sanitizeHtml(html: string): string { return html }

// Register with parent dialog's dirty state management
const { markDirty } = useTabDirtyState('documents', t('documents.title'))

const activeCampaignId = computed(() => campaignStore.activeCampaignId)

/* ---------- State ---------- */
const documents = ref<Document[]>([])
const searchQuery = ref('')
const editingDocument = ref<Document | null>(null)
const creatingDocument = ref(false)
const viewingDocumentReadonly = ref<Document | null>(null)
const showDeleteDialog = ref(false)
const deletingDocument = ref<Document | null>(null)
const saving = ref(false)
const deleting = ref(false)
const uploadingImage = ref(false)
const showImageGallery = ref(false)
const galleryImages = ref<string[]>([])
const uploadingPdf = ref(false)
const pdfFileInput = ref<HTMLInputElement | null>(null)
const viewingPdf = ref<Document | null>(null)
const showPdfPreview = ref(false)

// Image management (edit mode: when entityType is provided and not readonly)
const ownImages = ref<ImageFile[]>([])
const uploadingEntityImage = ref(false)
const entityImageFileInput = ref<HTMLInputElement | null>(null)

// Editor ref
const editorRef = ref<InstanceType<typeof EntityMarkdownEditor> | null>(null)

const documentForm = ref({
  title: '',
  content: '',
  date: new Date().toISOString().split('T')[0],
})

/* ---------- Computed ---------- */
const isEditing = computed(() => !!editingDocument.value || creatingDocument.value)

// Images to display: own images in edit mode, passed images in view mode
const displayImages = computed<ImageFile[]>(() => {
  if (props.entityType && !props.readonly) return ownImages.value
  return props.images || []
})

// Notify parent dialog about dirty state
watch(isEditing, dirty => markDirty(dirty), { immediate: true })

const filteredDocuments = computed(() => {
  if (!searchQuery.value) return documents.value
  const q = searchQuery.value.toLowerCase()
  return documents.value.filter(
    doc => doc.title.toLowerCase().includes(q) || doc.content.toLowerCase().includes(q),
  )
})

const canSave = computed(() => !!documentForm.value.title && !!documentForm.value.date)

/* ---------- Methods ---------- */
async function loadDocuments() {
  try {
    const data = await $fetch<Document[]>(
      `/api/entities/${props.entityId}/documents`,
      { query: { exclude_type: 'character_sheet' } },
    )
    documents.value = data
  }
  catch (e) {
    console.error('Failed to load documents:', e)
    documents.value = []
  }
}

function startCreating() {
  creatingDocument.value = true
  editingDocument.value = null
  documentForm.value = { title: '', content: '', date: new Date().toISOString().split('T')[0] }
}

function editDocument(doc: Document) {
  editingDocument.value = doc
  creatingDocument.value = false
  documentForm.value = {
    title: doc.title,
    content: doc.content ?? '',
    date: (doc.date || '').split('T')[0] || new Date().toISOString().split('T')[0],
  }
}

function cancelEditing() {
  editingDocument.value = null
  creatingDocument.value = false
  documentForm.value = { title: '', content: '', date: new Date().toISOString().split('T')[0] }
}

async function saveDocument() {
  if (!canSave.value) return
  saving.value = true
  try {
    if (editingDocument.value) {
      await $fetch(`/api/entities/${props.entityId}/documents/${editingDocument.value.id}`, {
        method: 'PATCH',
        body: documentForm.value,
      })
    }
    else {
      await $fetch(`/api/entities/${props.entityId}/documents`, {
        method: 'POST',
        body: documentForm.value,
      })
    }
    await loadDocuments()
    cancelEditing()
    emit('changed') // Notify parent that document count changed
  }
  catch (e) {
    console.error('Failed to save document:', e)
  }
  finally {
    saving.value = false
  }
}

function confirmDeleteDocument(doc: Document) {
  deletingDocument.value = doc
  showDeleteDialog.value = true
}

async function deleteDocument() {
  if (!deletingDocument.value) return
  deleting.value = true
  try {
    await $fetch(`/api/entities/${props.entityId}/documents/${deletingDocument.value.id}`, {
      method: 'DELETE',
    })
    await loadDocuments()
    showDeleteDialog.value = false
    deletingDocument.value = null
    emit('changed') // Notify parent that document count changed
  }
  catch (e) {
    console.error('Failed to delete document:', e)
  }
  finally {
    deleting.value = false
  }
}

function formatDate(dateString: string) {
  const date = new Date(dateString)
  return date.toLocaleDateString(locale.value === 'es' ? 'es-ES' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

async function handleImageUpload(files: File[], callback: (urls: string[]) => void) {
  uploadingImage.value = true
  const uploaded: string[] = []
  try {
    for (const file of files) {
      try {
        const formData = new FormData()
        formData.append('image', file)
        const res = await $fetch<{ image_url: string }>('/api/documents/upload-image', {
          method: 'POST',
          body: formData,
        })
        uploaded.push(res.image_url)
      }
      catch (e) {
        console.error('Failed to upload image:', e)
      }
    }
    // md-editor erwartet endgültige URLs
    callback(uploaded.map(u => (u.startsWith('/pictures/') ? u : `/pictures/${u}`)))
  }
  finally {
    uploadingImage.value = false
  }
}

async function openImageGallery() {
  showImageGallery.value = true
  try {
    const images = await $fetch<string[]>('/api/documents/images')
    galleryImages.value = images ?? []
  }
  catch (e) {
    console.error('Failed to load images:', e)
    galleryImages.value = []
  }
}

function insertImageFromGallery(image: string) {
  const src = image.startsWith('/pictures/') ? image : `/pictures/${image}`
  const markdown = `![](${src})`

  // Use EntityMarkdownEditor's insert API
  if (editorRef.value) {
    editorRef.value.insert(markdown)
  }
  else {
    // Fallback: append at end
    documentForm.value.content += `\n${markdown}\n`
  }

  showImageGallery.value = false
}

/* ---------- PDF Functions ---------- */
function triggerPdfUpload() {
  pdfFileInput.value?.click()
}

async function handlePdfUpload(event: Event) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]

  if (!file) return

  uploadingPdf.value = true

  try {
    // Create FormData
    const formData = new FormData()
    formData.append('entityId', String(props.entityId))
    formData.append('title', file.name.replace('.pdf', ''))
    formData.append('file', file)

    // Upload PDF
    await $fetch('/api/entity-documents/upload-pdf', {
      method: 'POST',
      body: formData,
    })

    // Reload documents
    await loadDocuments()

    // Reset input
    if (pdfFileInput.value) {
      pdfFileInput.value.value = ''
    }

    emit('changed') // Notify parent that document count changed
  }
  catch (error) {
    console.error('PDF upload failed:', error)
    showUploadError('pdf')
  }
  finally {
    uploadingPdf.value = false
  }
}

function openImage(img: ImageFile) {
  window.open(`/uploads/${img.image_url}`, '_blank')
}

/* ---------- Image management (edit mode) ---------- */
async function loadOwnImages() {
  if (!props.entityType || props.readonly) return
  try {
    const result = await $fetch<ImageFile[]>(`/api/entity-images/${props.entityId}`)
    ownImages.value = result
  }
  catch (e) {
    console.error('Failed to load entity images:', e)
  }
}

function triggerEntityImageUpload() {
  entityImageFileInput.value?.click()
}

async function handleEntityImageUpload(event: Event) {
  const target = event.target as HTMLInputElement
  const files = target.files
  if (!files || files.length === 0) return
  uploadingEntityImage.value = true
  try {
    const formData = new FormData()
    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      if (file) formData.append('images', file)
    }
    formData.append('entityId', props.entityId.toString())
    formData.append('entityType', props.entityType!)
    const response = await fetch('/api/entity-images/upload', { method: 'POST', body: formData })
    if (!response.ok) throw new Error('Upload failed')
    await loadOwnImages()
    emit('changed')
  }
  catch (e) {
    console.error('Failed to upload entity image:', e)
  }
  finally {
    uploadingEntityImage.value = false
    if (target) target.value = ''
  }
}

async function deleteEntityImage(imageId: number) {
  try {
    await $fetch(`/api/entity-images/${imageId}`, { method: 'DELETE' })
    ownImages.value = ownImages.value.filter(img => img.id !== imageId)
    emit('changed')
  }
  catch (e) {
    console.error('Failed to delete entity image:', e)
  }
}

function openDocument(doc: Document) {
  if (doc.file_type === 'pdf') {
    previewPdf(doc)
  }
  else if (props.readonly) {
    viewingDocumentReadonly.value = doc
  }
  else {
    editDocument(doc)
  }
}

function previewPdf(doc: Document) {
  viewingPdf.value = doc
  showPdfPreview.value = true
}

function downloadPdf(doc: Document) {
  if (!doc.file_path) return

  try {
    // Firefox-compatible: Direct link with download attribute
    // No Blob, no fetch - just a simple link click
    const link = document.createElement('a')
    link.href = `/documents/${doc.file_path}?download=1`
    link.download = `${doc.title}.pdf`
    link.style.display = 'none'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }
  catch (error) {
    console.error('Failed to download PDF:', error)
    showDownloadError()
  }
}

/* ---------- Lifecycle ---------- */
onMounted(async () => {
  loadDocuments()
  if (props.entityType && !props.readonly) {
    loadOwnImages()
  }
  // Load entities for linking - only load if not already loaded
  if (activeCampaignId.value) {
    await Promise.all([
      entitiesStore.fetchNPCs(activeCampaignId.value),
      entitiesStore.fetchLocations(activeCampaignId.value),
      entitiesStore.fetchItems(activeCampaignId.value),
      entitiesStore.fetchFactions(activeCampaignId.value),
      entitiesStore.fetchLore(activeCampaignId.value),
      entitiesStore.fetchPlayers(activeCampaignId.value),
    ])
  }
})
watch(() => props.entityId, () => {
  loadDocuments()
  if (props.entityType && !props.readonly) loadOwnImages()
})
</script>

<style scoped>
.entity-documents {
  min-height: 400px;
}
.image-card {
  cursor: pointer;
}
.pdf-viewer {
  width: 100%;
  min-height: 600px;
}
</style>

<style>
/* Global styles for entity badges in md-editor preview */
.entity-documents .entity-badge {
  cursor: pointer;
  transition: opacity 0.2s;
}
.entity-documents .entity-badge:hover {
  opacity: 0.8;
}
</style>
