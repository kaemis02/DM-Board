<template>
  <v-card
    :id="`faction-${faction.id}`"
    hover
    :variant="faction.archived_at ? 'outlined' : undefined"
    :class="['d-flex flex-column faction-card', { 'highlighted-card': isHighlighted }]"
    :style="{ height: '100%', cursor: 'pointer', opacity: faction.archived_at ? 0.6 : 1 }"
    draggable="true"
    @dragstart="e => { e.dataTransfer?.setData('entity-id', String(faction.id)); e.dataTransfer?.setData('entity-type', 'faction') }"
    @click="$emit('view', faction)"
    @contextmenu.prevent="quickLink.openContextMenu"
  >
    <!-- Pin Button (top right) -->
    <SharedPinButton
      :entity-id="faction.id"
      variant="icon"
      size="small"
      class="pin-button"
      @click.stop
    />

    <!-- Card Header with Image & Type -->
    <div class="d-flex align-start pa-4 pb-3">
      <!-- Avatar (clickable if image exists) -->
      <v-avatar
        :color="faction.image_url ? undefined : 'grey-lighten-2'"
        size="80"
        rounded="lg"
        class="mr-3 flex-shrink-0 faction-avatar"
        :style="faction.image_url ? 'cursor: pointer;' : ''"
        @click.stop="faction.image_url ? openImagePreview() : null"
      >
        <v-img v-if="faction.image_url" :src="`/uploads/${faction.image_url}`" cover />
        <v-icon v-else icon="mdi-shield-account" size="40" color="grey" />
      </v-avatar>

      <!-- Name & Metadata -->
      <div class="flex-grow-1" style="min-width: 0">
        <h3 class="faction-name mb-2">
          {{ faction.name }}
          <v-chip v-if="faction.archived_at" size="x-small" color="warning" variant="tonal" class="ml-1">
            {{ $t('common.archived') }}
          </v-chip>
        </h3>

        <!-- Type & Alignment Chips -->
        <div
          v-if="faction.metadata?.type || faction.metadata?.alignment"
          class="d-flex flex-wrap ga-1 mb-2"
        >
          <v-chip
            v-if="faction.metadata?.type"
            :prepend-icon="getFactionTypeIcon(faction.metadata.type)"
            size="x-small"
            color="primary"
            variant="tonal"
          >
            {{ $t(`factions.types.${faction.metadata.type}`) }}
          </v-chip>
          <v-chip
            v-if="faction.metadata?.alignment"
            :prepend-icon="getAlignmentIcon(faction.metadata.alignment)"
            :color="getAlignmentColor(faction.metadata.alignment)"
            size="x-small"
            variant="flat"
          >
            {{ $t(`factions.alignments.${faction.metadata.alignment}`) }}
          </v-chip>
        </div>

        <!-- Leader (always shown, takes same vertical space) -->
        <div
          class="text-body-small text-medium-emphasis"
          :style="{
            minHeight: faction.metadata?.type || faction.metadata?.alignment ? '20px' : '44px',
          }"
        >
          <span v-if="faction.leader_name">{{ $t('factions.leader') }}: {{ faction.leader_name }}</span>
        </div>
      </div>
    </div>

    <!-- Description (Fixed 3 lines) -->
    <v-card-text class="pt-0 pb-3" style="flex-grow: 0">
      <div class="faction-description">
        <p v-if="faction.description" class="text-body-medium text-medium-emphasis mb-0">
          {{ faction.description }}
        </p>
        <p v-else class="text-body-medium text-disabled mb-0 font-italic">
          {{ $t('common.noDescription') }}
        </p>
      </div>
    </v-card-text>

    <!-- Tags footer -->
    <v-card-text v-if="faction.tags?.length" class="pt-0 pb-2" style="flex-grow: 0; margin-top: auto">
      <SharedTagPinner :entity-id="faction.id" />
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
          <v-list-item prepend-icon="mdi-pencil" :title="$t('common.edit')" @click.stop="$emit('edit', faction)" />
          <v-list-item
            :prepend-icon="faction.archived_at ? 'mdi-package-up' : 'mdi-archive-arrow-down'"
            :title="faction.archived_at ? $t('common.unarchive') : $t('common.archive')"
            @click.stop="$emit('archive', faction)"
          />
          <v-list-item prepend-icon="mdi-delete" :title="$t('common.delete')" color="error" @click.stop="$emit('delete', faction)" />
        </v-list>
      </v-menu>
    </v-card-actions>
  </v-card>

  <!-- Image Preview Dialog -->
  <ImagePreviewDialog
    v-model="showImagePreview"
    :image-url="`/uploads/${faction.image_url}`"
    :title="faction.name"
    :subtitle="previewSubtitle"
    :chips="previewChips"
    :download-file-name="faction.name"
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
import ImagePreviewDialog from '~/components/shared/ImagePreviewDialog.vue'
import QuickLinkContextMenu from '~/components/shared/QuickLinkContextMenu.vue'
import QuickLinkEntitySelectDialog from '~/components/shared/QuickLinkEntitySelectDialog.vue'

import type { Faction } from '../../../types/faction'

interface Props {
  faction: Faction
  isHighlighted?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  isHighlighted: false,
})

const emit = defineEmits<{
  'view': [faction: Faction]
  'edit': [faction: Faction]
  'download': [faction: Faction]
  'archive': [faction: Faction]
  'delete': [faction: Faction]
  'linked': []
  'open-tab': [faction: Faction, tab: string]
  'moved': [faction: Faction, toFolderId: number | null, folderName: string | null]
  'move-error': [error: unknown]
}>()

const { t } = useI18n()

const { open: openWindow } = useWindowManager()

function openInWindow() {
  openWindow({
    id: `entity-faction-${props.faction.id}`,
    resourceKey: `entity-faction-${props.faction.id}`,
    title: props.faction.name,
    x: Math.round(window.innerWidth / 2 - 200),
    y: Math.round(window.innerHeight / 2 - 250),
    width: 400,
    height: 500,
    meta: { entityKind: 'faction', entityId: props.faction.id },
  })
}

// Quick Link - using composable for all state and handlers
const quickLink = useQuickLink({
  entityId: props.faction.id,
  entityName: props.faction.name,
  sourceType: 'Faction',
  onLinked: () => emit('linked'),
})

// Image Preview State
const showImagePreview = ref(false)

function openImagePreview() {
  if (!props.faction.image_url) return
  showImagePreview.value = true
}

// Build chips for preview dialog
const previewChips = computed(() => {
  const chips = []

  if (props.faction.metadata?.type) {
    chips.push({
      text: t(`factions.types.${props.faction.metadata.type}`),
      icon: getFactionTypeIcon(props.faction.metadata.type),
      color: 'primary',
      variant: 'tonal' as const,
    })
  }

  if (props.faction.metadata?.alignment) {
    chips.push({
      text: t(`factions.alignments.${props.faction.metadata.alignment}`),
      icon: getAlignmentIcon(props.faction.metadata.alignment),
      color: getAlignmentColor(props.faction.metadata.alignment),
      variant: 'flat' as const,
    })
  }

  return chips
})

// Build subtitle for preview dialog
const previewSubtitle = computed(() => {
  const parts = []
  if (props.faction.leader_name) parts.push(`${t('factions.leader')}: ${props.faction.leader_name}`)
  // Removed size - not used in metadata anymore
  return parts.join(' • ')
})

// Icon helpers
function getFactionTypeIcon(type: string): string {
  const icons: Record<string, string> = {
    guild: 'mdi-hammer-wrench',
    government: 'mdi-bank',
    military: 'mdi-sword-cross',
    criminal: 'mdi-skull',
    religious: 'mdi-church',
    merchant: 'mdi-cart',
    arcane: 'mdi-wizard-hat',
    secret: 'mdi-eye-off',
    mercenary: 'mdi-sword',
    noble: 'mdi-crown',
  }
  return icons[type] || 'mdi-shield-account'
}

function getAlignmentIcon(alignment: string): string {
  const icons: Record<string, string> = {
    lawful_good: 'mdi-shield-check',
    neutral_good: 'mdi-heart',
    chaotic_good: 'mdi-hand-heart',
    lawful_neutral: 'mdi-scale-balance',
    true_neutral: 'mdi-minus-circle',
    chaotic_neutral: 'mdi-dice-multiple',
    lawful_evil: 'mdi-gavel',
    neutral_evil: 'mdi-skull',
    chaotic_evil: 'mdi-fire',
  }
  return icons[alignment] || 'mdi-help'
}

function getAlignmentColor(alignment: string): string {
  const colors: Record<string, string> = {
    lawful_good: 'blue',
    neutral_good: 'green',
    chaotic_good: 'cyan',
    lawful_neutral: 'grey',
    true_neutral: 'grey-darken-2',
    chaotic_neutral: 'orange',
    lawful_evil: 'red-darken-2',
    neutral_evil: 'red',
    chaotic_evil: 'red-darken-4',
  }
  return colors[alignment] || 'grey'
}
</script>

<style scoped>
.faction-card {
  transition: all 0.3s ease;
  position: relative;
  background: var(--dm-bg-surface) !important;
  min-height: 180px;
}

.faction-card:hover {
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3), 0 0 0 1px var(--dm-accent, #c9a84c) !important;
}

.faction-name {
  font-family: var(--dm-font-brand, 'Cinzel', Georgia, serif);
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--dm-accent, #c9a84c);
  letter-spacing: 0.02em;
  line-height: 1.2;
}

.faction-avatar {
  border: 2px solid var(--dm-accent, #c9a84c);
  box-shadow: 0 0 8px rgba(201, 168, 76, 0.25);
}

.float-btn {
  opacity: 0;
  transition: opacity 0.15s;
}

.faction-card:hover .float-btn {
  opacity: 1;
}

.pin-button {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 1;
}

.faction-description {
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
