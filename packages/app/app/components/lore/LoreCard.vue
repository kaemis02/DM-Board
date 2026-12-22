<template>
  <v-card
    :id="`lore-${lore.id}`"
    hover
    :variant="lore.archived_at ? 'outlined' : undefined"
    :class="['d-flex flex-column lore-card', { 'highlighted-card': isHighlighted }]"
    :style="{ height: '100%', cursor: 'pointer', opacity: lore.archived_at ? 0.6 : 1 }"
    draggable="true"
    @dragstart="e => { e.dataTransfer?.setData('entity-id', String(lore.id)); e.dataTransfer?.setData('entity-type', 'lore') }"
    @click="$emit('view', lore)"
    @contextmenu.prevent="quickLink.openContextMenu"
  >
    <!-- Pin Button (top right) -->
    <SharedPinButton
      :entity-id="lore.id"
      variant="icon"
      size="small"
      class="pin-button"
      @click.stop
    />

    <!-- Card Header with Image & Type -->
    <div class="d-flex align-start pa-4 pb-3">
      <!-- Avatar (clickable if image exists) -->
      <v-avatar
        :color="lore.image_url ? undefined : 'grey-lighten-2'"
        size="80"
        rounded="lg"
        class="mr-3 flex-shrink-0 lore-avatar"
        :style="lore.image_url ? 'cursor: pointer;' : ''"
        @click.stop="lore.image_url ? openImagePreview() : null"
      >
        <v-img v-if="lore.image_url" :src="`/uploads/${lore.image_url}`" cover />
        <v-icon v-else icon="mdi-book-open-variant" size="40" color="grey" />
      </v-avatar>

      <!-- Name & Metadata -->
      <div class="flex-grow-1" style="min-width: 0">
        <h3 class="lore-name mb-2">
          {{ lore.name }}
          <v-chip v-if="lore.archived_at" size="x-small" color="warning" variant="tonal" class="ml-1">
            {{ $t('common.archived') }}
          </v-chip>
        </h3>

        <!-- Type Chip -->
        <div v-if="lore.metadata?.type" class="d-flex flex-wrap ga-1 mb-2">
          <v-chip
            :prepend-icon="getLoreTypeIcon(lore.metadata.type)"
            size="x-small"
            color="primary"
            variant="tonal"
          >
            {{ $t(`lore.types.${lore.metadata.type}`) }}
          </v-chip>
        </div>

        <!-- Date (for events) - always shown, takes same vertical space -->
        <div
          class="text-body-small text-medium-emphasis"
          :style="{ minHeight: lore.metadata?.type ? '20px' : '44px' }"
        >
          <template v-if="lore.metadata?.date">
            <v-icon icon="mdi-calendar" size="14" class="mr-1" />
            {{ lore.metadata.date }}
          </template>
        </div>
      </div>
    </div>

    <!-- Description (Fixed 3 lines) -->
    <v-card-text class="pt-0 pb-3" style="flex-grow: 0">
      <div class="lore-description">
        <p v-if="lore.description" class="text-body-medium text-medium-emphasis mb-0">
          {{ lore.description }}
        </p>
        <p v-else class="text-body-medium text-disabled mb-0 font-italic">
          {{ $t('common.noDescription') }}
        </p>
      </div>
    </v-card-text>

    <!-- Tags footer -->
    <v-card-text v-if="lore.tags?.length" class="pt-0 pb-2" style="flex-grow: 0; margin-top: auto">
      <SharedTagPinner :entity-id="lore.id" />
    </v-card-text>

    <!-- Actions: single 3-dots menu -->
    <v-divider />
    <v-card-actions class="px-3 py-1">
      <v-btn
        icon="mdi-open-in-app"
        size="small"
        variant="text"
        class="float-btn"
        :title="$t('common.openInWindow')"
        @click.stop="openInWindow"
      />
      <v-spacer />
      <v-menu>
        <template #activator="{ props: menuProps }">
          <v-btn v-bind="menuProps" icon="mdi-dots-vertical" size="small" variant="text" @click.stop />
        </template>
        <v-list density="compact">
          <v-list-item prepend-icon="mdi-pencil" :title="$t('common.edit')" @click.stop="$emit('edit', lore)" />
          <v-list-item
            :prepend-icon="lore.archived_at ? 'mdi-package-up' : 'mdi-archive-arrow-down'"
            :title="lore.archived_at ? $t('common.unarchive') : $t('common.archive')"
            @click.stop="$emit('archive', lore)"
          />
          <v-list-item prepend-icon="mdi-delete" :title="$t('common.delete')" color="error" @click.stop="$emit('delete', lore)" />
        </v-list>
      </v-menu>
    </v-card-actions>
  </v-card>

  <!-- Image Preview Dialog -->
  <ImagePreviewDialog
    v-model="showImagePreview"
    :image-url="`/uploads/${lore.image_url}`"
    :title="lore.name"
    :subtitle="previewSubtitle"
    :chips="previewChips"
    :download-file-name="lore.name"
  />

  <!-- Quick Link Context Menu -->
  <QuickLinkContextMenu
    v-model="quickLink.showContextMenu.value"
    v-bind="quickLink.contextMenuProps.value"
    @select="quickLink.handleQuickLinkSelect"
  />

  <!-- Quick Link Entity Select Dialog -->
  <QuickLinkEntitySelectDialog
    v-model="quickLink.showEntitySelectDialog.value"
    v-bind="quickLink.entitySelectDialogProps.value"
    @linked="quickLink.handleLinked"
  />
</template>

<script setup lang="ts">
import type { Lore } from '../../../types/lore'
import ImagePreviewDialog from '~/components/shared/ImagePreviewDialog.vue'
import QuickLinkContextMenu from '~/components/shared/QuickLinkContextMenu.vue'
import QuickLinkEntitySelectDialog from '~/components/shared/QuickLinkEntitySelectDialog.vue'

interface Props {
  lore: Lore
  isHighlighted?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  isHighlighted: false,
})

const emit = defineEmits<{
  'view': [lore: Lore]
  'edit': [lore: Lore]
  'download': [lore: Lore]
  'archive': [lore: Lore]
  'delete': [lore: Lore]
  'linked': []
  'open-tab': [lore: Lore, tab: string]
  'moved': [lore: Lore, toFolderId: number | null, folderName: string | null]
  'move-error': [error: unknown]
}>()

const { t } = useI18n()

const { open: openWindow } = useWindowManager()

function openInWindow() {
  openWindow({
    id: `entity-lore-${props.lore.id}`,
    resourceKey: `entity-lore-${props.lore.id}`,
    title: props.lore.name,
    x: Math.round(window.innerWidth / 2 - 200),
    y: Math.round(window.innerHeight / 2 - 250),
    width: 400,
    height: 500,
    meta: { entityKind: 'lore', entityId: props.lore.id },
  })
}

// Quick Link - using composable for all state and handlers
const quickLink = useQuickLink({
  entityId: props.lore.id,
  entityName: props.lore.name,
  sourceType: 'Lore',
  onLinked: () => emit('linked'),
})

// Image Preview State
const showImagePreview = ref(false)

function openImagePreview() {
  if (!props.lore.image_url) return
  showImagePreview.value = true
}

// Build chips for preview dialog
const previewChips = computed(() => {
  const chips = []

  if (props.lore.metadata?.type) {
    chips.push({
      text: t(`lore.types.${props.lore.metadata.type}`),
      icon: getLoreTypeIcon(props.lore.metadata.type),
      color: 'primary',
      variant: 'tonal' as const,
    })
  }

  return chips
})

// Build subtitle for preview dialog
const previewSubtitle = computed(() => {
  const parts = []
  if (props.lore.metadata?.type) {
    parts.push(t(`lore.types.${props.lore.metadata.type}`))
  }
  if (props.lore.metadata?.date) {
    parts.push(props.lore.metadata.date)
  }
  return parts.join(' • ')
})

// Icon helper for lore types
function getLoreTypeIcon(type: string): string {
  const icons: Record<string, string> = {
    object: 'mdi-cube',
    plant: 'mdi-flower',
    place: 'mdi-map-marker',
    event: 'mdi-calendar-star',
    creature: 'mdi-paw',
    concept: 'mdi-lightbulb',
    magic: 'mdi-wizard-hat',
    religion: 'mdi-church',
  }
  return icons[type] || 'mdi-book-open-variant'
}
</script>

<style scoped>
.lore-card {
  transition: all 0.3s ease;
  position: relative;
  background: var(--dm-bg-surface) !important;
  min-height: 180px;
}

.lore-card:hover {
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3), 0 0 0 1px var(--dm-accent, #c9a84c) !important;
}

.lore-name {
  font-family: var(--dm-font-brand, 'Cinzel', Georgia, serif);
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--dm-accent, #c9a84c);
  letter-spacing: 0.02em;
  line-height: 1.2;
}

.lore-avatar {
  border: 2px solid var(--dm-accent, #c9a84c);
  box-shadow: 0 0 8px rgba(201, 168, 76, 0.25);
}

.float-btn {
  opacity: 0;
  transition: opacity 0.15s;
}

.lore-card:hover .float-btn {
  opacity: 1;
}

.pin-button {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 1;
}

.lore-description {
  display: -webkit-box;
  line-clamp: 3;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
  min-height: 60px;
}

.highlighted-card {
  animation: highlight-pulse 2s ease-in-out;
  box-shadow: 0 0 0 3px rgba(var(--v-theme-primary), 0.4) !important;
}

@keyframes highlight-pulse {
  0%,
  100% {
    box-shadow: 0 0 0 0 rgba(var(--v-theme-primary), 0);
  }
  50% {
    box-shadow: 0 0 0 8px rgba(var(--v-theme-primary), 0.4);
  }
}
</style>
