<template>
  <v-card
    :id="`item-${item.id}`"
    hover
    :variant="item.archived_at ? 'outlined' : undefined"
    :class="['d-flex flex-column item-card', { 'highlighted-card': isHighlighted }]"
    :style="{ height: '100%', cursor: 'pointer', opacity: item.archived_at ? 0.6 : 1 }"
    draggable="true"
    @dragstart="e => { e.dataTransfer?.setData('entity-id', String(item.id)); e.dataTransfer?.setData('entity-type', 'item') }"
    @click="$emit('view', item)"
    @contextmenu.prevent="quickLink.openContextMenu"
  >
    <!-- Pin Button (top right) -->
    <SharedPinButton
      :entity-id="item.id"
      variant="icon"
      size="small"
      class="pin-button"
      @click.stop
    />

    <!-- Card Header with Image & Rarity -->
    <div class="d-flex align-start pa-4 pb-3">
      <!-- Avatar (clickable if image exists) -->
      <v-avatar
        :color="item.image_url ? undefined : 'grey-darken-3'"
        size="56"
        class="mr-3 flex-shrink-0 item-avatar"
        :style="item.image_url ? 'cursor: pointer;' : ''"
        @click.stop="item.image_url ? openImagePreview() : null"
      >
        <v-img v-if="item.image_url" :src="`/uploads/${item.image_url}`" cover />
        <v-icon v-else icon="mdi-sword" size="28" color="grey" />
      </v-avatar>

      <!-- Name & Metadata -->
      <div class="flex-grow-1" style="min-width: 0">
        <h3 class="item-name mb-2" style="line-height: 1.2">
          {{ item.name }}
          <v-chip v-if="item.archived_at" size="x-small" color="warning" variant="tonal" class="ml-1">
            {{ $t('common.archived') }}
          </v-chip>
        </h3>

        <!-- Type & Rarity Chips -->
        <div v-if="item.metadata?.type || item.metadata?.rarity" class="d-flex flex-wrap ga-1 mb-2">
          <v-chip
            v-if="item.metadata?.type"
            :prepend-icon="getItemTypeIcon(item.metadata.type)"
            size="x-small"
            color="primary"
            variant="tonal"
          >
            {{ $t(`items.types.${item.metadata.type}`) }}
          </v-chip>
          <v-chip
            v-if="item.metadata?.rarity"
            :color="getRarityColor(item.metadata.rarity)"
            size="x-small"
            variant="flat"
          >
            {{ $t(`items.rarities.${item.metadata.rarity}`) }}
          </v-chip>
        </div>

        <!-- Value & Weight (always shown, takes same vertical space) -->
        <div
          class="text-body-small text-medium-emphasis"
          :style="{ minHeight: item.metadata?.type || item.metadata?.rarity ? '20px' : '44px' }"
        >
          <span v-if="item.metadata?.value">{{ item.metadata.value }}</span>
          <span v-if="item.metadata?.value && item.metadata?.weight"> • </span>
          <span v-if="item.metadata?.weight">{{ item.metadata.weight }}</span>
        </div>
      </div>
    </div>

    <!-- Description (Fixed 3 lines) -->
    <v-card-text class="pt-0 pb-3" style="flex-grow: 0">
      <div class="item-description">
        <p v-if="item.description" class="text-body-medium text-medium-emphasis mb-0">
          {{ item.description }}
        </p>
        <p v-else class="text-body-medium text-disabled mb-0 font-italic">
          {{ $t('common.noDescription') }}
        </p>
      </div>
    </v-card-text>

    <!-- Tags footer -->
    <v-card-text v-if="item.tags?.length" class="pt-0 pb-2" style="flex-grow: 0; margin-top: auto">
      <SharedTagPinner :entity-id="item.id" />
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
          <v-list-item prepend-icon="mdi-pencil" :title="$t('common.edit')" @click.stop="$emit('edit', item)" />
          <v-list-item
            :prepend-icon="item.archived_at ? 'mdi-package-up' : 'mdi-archive-arrow-down'"
            :title="item.archived_at ? $t('common.unarchive') : $t('common.archive')"
            @click.stop="$emit('archive', item)"
          />
          <v-list-item prepend-icon="mdi-delete" :title="$t('common.delete')" color="error" @click.stop="$emit('delete', item)" />
        </v-list>
      </v-menu>
    </v-card-actions>
  </v-card>

  <!-- Image Preview Dialog -->
  <ImagePreviewDialog
    v-model="showImagePreview"
    :image-url="`/uploads/${item.image_url}`"
    :title="item.name"
    :subtitle="previewSubtitle"
    :chips="previewChips"
    :download-file-name="item.name"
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
import type { Item } from '~~/types/item'
import ImagePreviewDialog from '~/components/shared/ImagePreviewDialog.vue'
import QuickLinkContextMenu from '~/components/shared/QuickLinkContextMenu.vue'
import QuickLinkEntitySelectDialog from '~/components/shared/QuickLinkEntitySelectDialog.vue'

interface Props {
  item: Item
  isHighlighted?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  isHighlighted: false,
})

const emit = defineEmits<{
  'view': [item: Item]
  'edit': [item: Item]
  'download': [item: Item]
  'archive': [item: Item]
  'delete': [item: Item]
  'linked': []
  'open-tab': [item: Item, tab: string]
  'moved': [item: Item, toFolderId: number | null, folderName: string | null]
  'move-error': [error: unknown]
}>()

const { getItemTypeIcon } = useEntityIcons()
const { t } = useI18n()

const { open: openWindow } = useWindowManager()

function openInWindow() {
  openWindow({
    id: `entity-item-${props.item.id}`,
    resourceKey: `entity-item-${props.item.id}`,
    title: props.item.name,
    x: Math.round(window.innerWidth / 2 - 200),
    y: Math.round(window.innerHeight / 2 - 250),
    width: 400,
    height: 500,
    meta: { entityKind: 'item', entityId: props.item.id },
  })
}

// Quick Link - using composable for all state and handlers
const quickLink = useQuickLink({
  entityId: props.item.id,
  entityName: props.item.name,
  sourceType: 'Item',
  onLinked: () => emit('linked'),
})

// Image Preview State
const showImagePreview = ref(false)

function openImagePreview() {
  if (!props.item.image_url) return
  showImagePreview.value = true
}

// Build chips for preview dialog
const previewChips = computed(() => {
  const chips = []

  if (props.item.metadata?.type) {
    chips.push({
      text: t(`items.types.${props.item.metadata.type}`),
      icon: getItemTypeIcon(props.item.metadata.type),
      color: 'primary',
      variant: 'tonal' as const,
    })
  }

  if (props.item.metadata?.rarity) {
    chips.push({
      text: t(`items.rarities.${props.item.metadata.rarity}`),
      color: getRarityColor(props.item.metadata.rarity),
      variant: 'flat' as const,
    })
  }

  return chips
})

// Build subtitle for preview dialog
const previewSubtitle = computed(() => {
  const parts = []
  if (props.item.metadata?.value) parts.push(props.item.metadata.value)
  if (props.item.metadata?.weight) parts.push(props.item.metadata.weight)
  return parts.join(' • ')
})

// Helper function for rarity colors
function getRarityColor(rarity: string) {
  const colors: Record<string, string> = {
    common: 'grey',
    uncommon: 'green',
    rare: 'blue',
    very_rare: 'purple',
    legendary: 'orange',
    artifact: 'red',
  }
  return colors[rarity] || 'grey'
}

// Icon helper now comes from useEntityIcons composable
</script>

<style scoped>
.item-card {
  transition: all 0.3s ease;
  position: relative;
  background: var(--dm-bg-surface) !important;
  min-height: 180px;
}

.item-card:hover {
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3), 0 0 0 1px var(--dm-accent, #c9a84c) !important;
}

.item-name {
  font-family: 'Cinzel', Georgia, serif;
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--dm-accent, #c9a84c);
  letter-spacing: 0.02em;
}

.item-avatar {
  border: 2px solid var(--dm-accent, #c9a84c);
  box-shadow: 0 0 8px rgba(201, 168, 76, 0.25);
}

.float-btn {
  opacity: 0;
  transition: opacity 0.15s;
}

.item-card:hover .float-btn {
  opacity: 1;
}

.pin-button {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 1;
}

.item-description {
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
