<template>
  <v-card
    :id="`npc-${npc.id}`"
    hover
    :class="['d-flex flex-column npc-card', { 'highlighted-card': isHighlighted }]"
    :variant="npc.archived_at ? 'outlined' : undefined"
    :style="{ height: '100%', cursor: 'pointer', opacity: npc.archived_at ? 0.6 : 1 }"
    draggable="true"
    @dragstart="e => { e.dataTransfer?.setData('entity-id', String(npc.id)); e.dataTransfer?.setData('entity-type', 'npc') }"
    @click="$emit('view', npc)"
    @contextmenu.prevent="quickLink.openContextMenu"
  >
    <!-- Pin Button (top right) -->
    <SharedPinButton
      :entity-id="npc.id"
      variant="icon"
      size="small"
      class="pin-button"
      @click.stop
    />

    <!-- Card Header with Image & Status -->
    <div class="d-flex align-start pa-4 pb-3">
      <!-- Avatar (clickable if image exists) -->
      <v-avatar
        :color="npc.image_url ? undefined : 'grey-darken-3'"
        size="56"
        class="mr-3 flex-shrink-0 npc-avatar"
        :style="npc.image_url ? 'cursor: pointer;' : ''"
        @click.stop="npc.image_url ? openImagePreview() : null"
      >
        <v-img v-if="npc.image_url" :src="`/uploads/${npc.image_url}`" cover />
        <v-icon v-else icon="mdi-account" size="28" color="grey" />
      </v-avatar>

      <!-- Name & Metadata -->
      <div class="flex-grow-1" style="min-width: 0">
        <h3 class="npc-name mb-2" style="line-height: 1.2">
          {{ npc.name }}
          <v-chip v-if="npc.archived_at" size="x-small" color="warning" variant="tonal" class="ml-1">
            {{ $t('common.archived') }}
          </v-chip>
        </h3>

        <!-- Type & Status Chips -->
        <div v-if="toArray(npc.metadata?.type).length || npc.metadata?.status" class="d-flex flex-wrap ga-1 mb-2">
          <v-chip
            v-for="tp in toArray(npc.metadata?.type)"
            :key="tp"
            :prepend-icon="getNpcTypeIcon(tp)"
            size="x-small"
            color="primary"
            variant="tonal"
          >
            {{ $t(`npcs.types.${tp}`) }}
          </v-chip>
          <v-chip
            v-if="npc.metadata?.status"
            :prepend-icon="getNpcStatusIcon(npc.metadata.status)"
            :color="getNpcStatusColor(npc.metadata.status)"
            size="x-small"
            variant="flat"
          >
            {{ $t(`npcs.statuses.${npc.metadata.status}`) }}
          </v-chip>
        </div>

        <!-- Race & Class (always shown, takes same vertical space) -->
        <div
          class="text-body-small text-medium-emphasis"
          :style="{ minHeight: toArray(npc.metadata?.type).length || npc.metadata?.status ? '20px' : '44px' }"
        >
          <span v-if="npc.metadata?.race">{{ getRaceDisplayName(npc.metadata.race) }}</span>
          <span v-if="npc.metadata?.race && toArray(npc.metadata?.class).length"> • </span>
          <span v-if="toArray(npc.metadata?.class).length">{{ getClassesDisplay(npc.metadata?.class) }}</span>
        </div>
      </div>
    </div>

    <!-- Description (Fixed 3 lines) -->
    <v-card-text class="pt-0 pb-3" style="flex-grow: 0">
      <div class="npc-description">
        <p v-if="npc.description" class="text-body-medium text-medium-emphasis mb-0">
          {{ npc.description }}
        </p>
        <p v-else class="text-body-medium text-disabled mb-0 font-italic">
          {{ $t('common.noDescription') }}
        </p>
      </div>
    </v-card-text>

    <!-- Combat Stats Row (HP / Initiative / Condition) -->
    <v-card-text v-if="npc.metadata?.hp_max || npc.metadata?.initiative != null || npc.metadata?.condition" class="pt-0 pb-2" style="flex-grow: 0">
      <div class="d-flex flex-wrap ga-2 align-center">
        <!-- HP quick-edit inline control -->
        <div v-if="npc.metadata?.hp_max" class="hp-inline-control" @click.stop>
          <v-btn
            icon="mdi-minus"
            size="default"
            variant="tonal"
            :color="hpColor"
            class="hp-btn"
            @click.stop="adjustHp(-1)"
          />
          <div v-if="hpEditMode" class="hp-input-wrap">
            <input
              ref="hpInputRef"
              v-model.number="localHp"
              type="number"
              class="hp-exact-input"
              :min="0"
              :max="npc.metadata.hp_max"
              @blur="onHpInputBlur"
              @keydown.enter="onHpInputBlur"
              @keydown.esc="hpEditMode = false"
              @click.stop
            />
          </div>
          <div v-else class="hp-display" :style="{ color: `rgb(var(--v-theme-${hpColor}))` }" @click.stop="openHpEdit">
            <v-icon icon="mdi-heart" size="14" class="mr-1" />
            <span class="hp-current">{{ localHp }}</span>
            <span class="hp-sep"> / </span>
            <span class="hp-max">{{ npc.metadata.hp_max }}</span>
          </div>
          <v-btn
            icon="mdi-plus"
            size="default"
            variant="tonal"
            :color="hpColor"
            class="hp-btn"
            @click.stop="adjustHp(1)"
          />
        </div>
        <!-- Mana quick-edit (not shown in D&D 5e — no mana concept) -->
        <div v-if="npc.metadata?.mana_max && !isDnd5e" class="hp-inline-control" @click.stop>
          <v-btn icon="mdi-minus" size="default" variant="tonal" color="indigo" class="hp-btn" @click.stop="adjustMana(-1)" />
          <div class="hp-display" style="color: #7986cb" @click.stop="openManaEdit">
            <v-icon icon="mdi-water" size="14" class="mr-1" />
            <span class="hp-current">{{ localMana }}</span>
            <span class="hp-sep"> / </span>
            <span class="hp-max">{{ npc.metadata.mana_max }}</span>
          </div>
          <v-btn icon="mdi-plus" size="default" variant="tonal" color="indigo" class="hp-btn" @click.stop="adjustMana(1)" />
        </div>
        <!-- Stamina quick-edit (not shown in D&D 5e) -->
        <div v-if="npc.metadata?.stamina_max && !isDnd5e" class="hp-inline-control" @click.stop>
          <v-btn icon="mdi-minus" size="default" variant="tonal" color="teal" class="hp-btn" @click.stop="adjustStamina(-1)" />
          <div class="hp-display" style="color: #26a69a" @click.stop="openStaminaEdit">
            <v-icon icon="mdi-lightning-bolt" size="14" class="mr-1" />
            <span class="hp-current">{{ localStamina }}</span>
            <span class="hp-sep"> / </span>
            <span class="hp-max">{{ npc.metadata.stamina_max }}</span>
          </div>
          <v-btn icon="mdi-plus" size="default" variant="tonal" color="teal" class="hp-btn" @click.stop="adjustStamina(1)" />
        </div>
        <v-chip v-if="npc.metadata?.initiative != null" size="x-small" color="warning" variant="tonal" prepend-icon="mdi-sword">
          {{ $t('npcs.initiative') }}: {{ npc.metadata.initiative }}
        </v-chip>
        <v-chip v-if="npc.metadata?.condition" size="x-small" color="purple" variant="tonal">
          {{ npc.metadata.condition }}
        </v-chip>
      </div>
      <!-- HP bar -->
      <div v-if="npc.metadata?.hp_max" class="hp-bar mt-1">
        <div class="hp-bar-fill" :style="{ width: `${hpPercent}%`, background: hpBarColor }" />
      </div>
      <!-- Mana bar (not in D&D 5e) -->
      <div v-if="npc.metadata?.mana_max && !isDnd5e" class="hp-bar mt-1">
        <div class="hp-bar-fill" :style="{ width: `${manaPercent}%`, background: '#5c6bc0' }" />
      </div>
      <!-- Stamina bar (not in D&D 5e) -->
      <div v-if="npc.metadata?.stamina_max && !isDnd5e" class="hp-bar mt-1">
        <div class="hp-bar-fill" :style="{ width: `${staminaPercent}%`, background: '#26a69a' }" />
      </div>
    </v-card-text>

    <!-- Compact Stat Attribute Band -->
    <v-card-text v-if="statAttributes.length > 0" class="pt-0 pb-2" style="flex-grow: 0">
      <div class="stat-band">
        <div v-for="attr in statAttributes" :key="attr.id || attr.name" class="stat-cell">
          <div class="stat-abbrev">{{ attr.abbrev || attr.name.slice(0, 3).toUpperCase() }}</div>
          <div class="stat-value">{{ attr.value }}</div>
        </div>
      </div>
    </v-card-text>

    <!-- Location & Tags footer -->
    <v-card-text v-if="npc.metadata?.location || npc.tags?.length" class="pt-0 pb-2" style="flex-grow: 0; margin-top: auto">
      <div class="d-flex align-center flex-wrap" style="gap: 6px">
        <v-chip v-if="npc.metadata?.location" prepend-icon="mdi-map-marker" size="x-small" variant="outlined" color="primary">
          {{ npc.metadata.location }}
        </v-chip>
        <SharedTagPinner :entity-id="npc.id" />
      </div>
    </v-card-text>

    <!-- Actions: single 3-dots menu -->
    <v-divider />
    <v-card-actions class="px-3 py-1">
      <!-- Float in window button (hover only) -->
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
          <v-list-item prepend-icon="mdi-pencil" :title="$t('common.edit')" @click.stop="$emit('edit', npc)" />
          <v-divider />
          <v-list-item
            :prepend-icon="npc.archived_at ? 'mdi-package-up' : 'mdi-archive-arrow-down'"
            :title="npc.archived_at ? $t('common.unarchive') : $t('common.archive')"
            @click.stop="$emit('archive', npc)"
          />
          <v-list-item prepend-icon="mdi-delete" :title="$t('common.delete')" color="error" @click.stop="$emit('delete', npc)" />
        </v-list>
      </v-menu>
    </v-card-actions>
  </v-card>

  <!-- Image Preview Dialog -->
  <ImagePreviewDialog
    v-model="showImagePreview"
    :image-url="`/uploads/${npc.image_url}`"
    :title="npc.name"
    :subtitle="previewSubtitle"
    :chips="previewChips"
    :download-file-name="npc.name"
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
import type { NPC } from '~~/types/npc'
import ImagePreviewDialog from '~/components/shared/ImagePreviewDialog.vue'
import QuickLinkContextMenu from '~/components/shared/QuickLinkContextMenu.vue'
import QuickLinkEntitySelectDialog from '~/components/shared/QuickLinkEntitySelectDialog.vue'
import { getNpcTypeIcon, getNpcStatusIcon, getNpcStatusColor } from '~/utils/npc-icons'
import { toArray } from '~/utils/array'


interface Props {
  npc: NPC
  isHighlighted?: boolean
  races?: Array<{ name: string, name_de?: string | null, name_en?: string | null }>
  classes?: Array<{ name: string, name_de?: string | null, name_en?: string | null }>
}

const props = withDefaults(defineProps<Props>(), {
  isHighlighted: false,
  races: () => [],
  classes: () => [],
})

const emit = defineEmits<{
  'view': [npc: NPC]
  'edit': [npc: NPC]
  'download': [npc: NPC]
  'archive': [npc: NPC]
  'delete': [npc: NPC]
  'linked': []
  'open-tab': [npc: NPC, tab: string]
  'moved': [npc: NPC, toFolderId: number | null, folderName: string | null]
  'move-error': [error: unknown]
}>()

const { t } = useI18n()
const campaignStore = useCampaignStore()
const isDnd5e = computed(() => campaignStore.gameSystem?.id === 'dnd5e')

// HP quick edit
const localHp = ref<number>(props.npc.metadata?.hp_current ?? props.npc.metadata?.hp_max ?? 0)
const hpEditMode = ref(false)
const hpInputRef = ref<HTMLInputElement | null>(null)
watch(() => props.npc.metadata?.hp_current, (v) => {
  if (v !== undefined && v !== null) localHp.value = v
})

const hpPercent = computed(() => {
  const max = props.npc.metadata?.hp_max
  if (!max) return 0
  return Math.max(0, Math.min(100, Math.round((localHp.value / max) * 100)))
})
const hpColor = computed(() => hpPercent.value > 60 ? 'success' : hpPercent.value > 25 ? 'warning' : 'error')
const hpBarColor = computed(() => hpPercent.value > 60 ? '#4caf50' : hpPercent.value > 25 ? '#ff9800' : '#f44336')

function adjustHp(delta: number) {
  const max = props.npc.metadata?.hp_max ?? 999
  localHp.value = Math.max(0, Math.min(max, localHp.value + delta))
  submitHp()
}

function openHpEdit() {
  hpEditMode.value = true
  nextTick(() => hpInputRef.value?.focus())
}

function onHpInputBlur() {
  const max = props.npc.metadata?.hp_max ?? 999
  localHp.value = Math.max(0, Math.min(max, localHp.value || 0))
  hpEditMode.value = false
  submitHp()
}

async function submitHp() {
  try {
    await $fetch(`/api/npcs/${props.npc.id}`, {
      method: 'PATCH',
      body: { metadata: { ...props.npc.metadata, hp_current: localHp.value } },
    })
  }
  catch { /* silent */ }
}

// Mana quick edit
const localMana = ref<number>(props.npc.metadata?.mana_current ?? props.npc.metadata?.mana_max ?? 0)
watch(() => props.npc.metadata?.mana_current, (v) => { if (v != null) localMana.value = Number(v) })
const manaPercent = computed(() => {
  const max = props.npc.metadata?.mana_max as number | undefined
  if (!max) return 0
  return Math.max(0, Math.min(100, Math.round((localMana.value / max) * 100)))
})
function adjustMana(delta: number) {
  const max = (props.npc.metadata?.mana_max as number) ?? 999
  localMana.value = Math.max(0, Math.min(max, localMana.value + delta))
  submitMana()
}
function openManaEdit() {
  const val = window.prompt('Mana:', String(localMana.value))
  if (val !== null) {
    const parsed = parseInt(val, 10)
    const max = (props.npc.metadata?.mana_max as number) ?? 999
    if (!isNaN(parsed)) { localMana.value = Math.max(0, Math.min(max, parsed)); submitMana() }
  }
}
async function submitMana() {
  try { await $fetch(`/api/npcs/${props.npc.id}`, { method: 'PATCH', body: { metadata: { ...props.npc.metadata, mana_current: localMana.value } } }) }
  catch { /* silent */ }
}

// Stamina quick edit
const localStamina = ref<number>(props.npc.metadata?.stamina_current ?? props.npc.metadata?.stamina_max ?? 0)
watch(() => props.npc.metadata?.stamina_current, (v) => { if (v != null) localStamina.value = Number(v) })
const staminaPercent = computed(() => {
  const max = props.npc.metadata?.stamina_max as number | undefined
  if (!max) return 0
  return Math.max(0, Math.min(100, Math.round((localStamina.value / max) * 100)))
})
function adjustStamina(delta: number) {
  const max = (props.npc.metadata?.stamina_max as number) ?? 999
  localStamina.value = Math.max(0, Math.min(max, localStamina.value + delta))
  submitStamina()
}
function openStaminaEdit() {
  const val = window.prompt('Stamina:', String(localStamina.value))
  if (val !== null) {
    const parsed = parseInt(val, 10)
    const max = (props.npc.metadata?.stamina_max as number) ?? 999
    if (!isNaN(parsed)) { localStamina.value = Math.max(0, Math.min(max, parsed)); submitStamina() }
  }
}
async function submitStamina() {
  try { await $fetch(`/api/npcs/${props.npc.id}`, { method: 'PATCH', body: { metadata: { ...props.npc.metadata, stamina_current: localStamina.value } } }) }
  catch { /* silent */ }
}


const { open: openWindow } = useWindowManager()

function openInWindow() {
  openWindow({
    id: `entity-npc-${props.npc.id}`,
    resourceKey: `entity-npc-${props.npc.id}`,
    title: props.npc.name,
    x: Math.round(window.innerWidth / 2 - 200),
    y: Math.round(window.innerHeight / 2 - 250),
    width: 400,
    height: 500,
    meta: { entityKind: 'npc', entityId: props.npc.id },
  })
}

// Image Preview State
const showImagePreview = ref(false)

function openImagePreview() {
  if (!props.npc.image_url) return
  showImagePreview.value = true
}

// Quick Link - using composable for all state and handlers
const quickLink = useQuickLink({
  entityId: props.npc.id,
  entityName: props.npc.name,
  sourceType: 'NPC',
  onLinked: () => emit('linked'),
})

// Build chips for preview dialog
const previewChips = computed(() => {
  const chips = []

  for (const tp of toArray(props.npc.metadata?.type)) {
    chips.push({
      text: t(`npcs.types.${tp}`),
      icon: getNpcTypeIcon(tp),
      color: 'primary',
      variant: 'tonal' as const,
    })
  }

  if (props.npc.metadata?.status) {
    chips.push({
      text: t(`npcs.statuses.${props.npc.metadata.status}`),
      icon: getNpcStatusIcon(props.npc.metadata.status),
      color: getNpcStatusColor(props.npc.metadata.status),
      variant: 'flat' as const,
    })
  }

  return chips
})

// Build subtitle for preview dialog (Race • Class)
const previewSubtitle = computed(() => {
  const parts = []
  if (props.npc.metadata?.race) parts.push(getRaceDisplayName(props.npc.metadata.race))
  if (toArray(props.npc.metadata?.class).length) parts.push(getClassesDisplay(props.npc.metadata?.class))
  return parts.join(' • ')
})

// Helper functions for display names
function getRaceDisplayName(raceName: string): string {
  const race = props.races.find(r => r.name === raceName)
  if (!race) return raceName

  if (race.name_de && race.name_en) {
    return race.name_en
  }
  return race.name
}

function getClassDisplayName(className: string): string {
  const classData = props.classes.find(c => c.name === className)
  if (!classData) return className

  if (classData.name_de && classData.name_en) {
    return classData.name_en
  }
  return classData.name
}

function getClassesDisplay(val: string | string[] | undefined): string {
  if (!val) return ''
  const arr = Array.isArray(val) ? val : [val]
  return arr.map(c => getClassDisplayName(c)).join(', ')
}

// Compact attribute band — shows up to 6 stats from first stat group if present in metadata
const statAttributes = computed(() => {
  type StatAttr = { id?: string, name: string, abbrev?: string, value: number }
  type StatGroup = { attributes?: StatAttr[] }
  const groups = props.npc.metadata?.stat_groups as StatGroup[] | undefined
  if (!groups?.length) return [] as StatAttr[]
  return (groups[0]?.attributes ?? []).slice(0, 6) as StatAttr[]
})

// Icon helpers imported from ~/utils/npc-icons
</script>

<style scoped>
.npc-card {
  position: relative;
  min-height: 180px;
  /* background and hover overridden by dm-base.css entity card rules */
}

.npc-name {
  font-family: 'Cinzel', Georgia, serif;
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--dm-accent, #c9a84c);
  letter-spacing: 0.02em;
}

.npc-avatar {
  border: 2px solid var(--dm-accent, #c9a84c);
  box-shadow: 0 0 8px rgba(201, 168, 76, 0.25);
}

.float-btn {
  opacity: 0.6;
  transition: opacity 0.15s;
}

.npc-card:hover .float-btn {
  opacity: 1;
}

.hp-bar {
  height: 6px;
  background: rgba(255,255,255,0.1);
  border-radius: 3px;
  overflow: hidden;
}

.hp-bar-fill {
  height: 100%;
  border-radius: 2px;
  transition: width 0.3s ease, background 0.3s ease;
}

/* Inline HP control */
.hp-inline-control {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 140px;
}

.hp-btn {
  min-width: 36px !important;
  min-height: 36px !important;
  transition: opacity 0.15s, transform 0.1s;
}

.hp-btn:active {
  transform: scale(0.92);
}

.hp-display {
  display: flex;
  align-items: center;
  min-width: 72px;
  justify-content: center;
  cursor: text;
  padding: 4px 10px;
  border-radius: 8px;
  background: rgba(255,255,255,0.05);
  border: 1px solid currentColor;
  transition: background 0.15s;
  user-select: none;
}

.hp-display:hover {
  background: rgba(255,255,255,0.10);
}

.hp-current {
  font-size: 1.1rem;
  font-weight: 700;
  line-height: 1;
}

.hp-sep {
  font-size: 0.75rem;
  opacity: 0.55;
  margin: 0 1px;
}

.hp-max {
  font-size: 0.75rem;
  opacity: 0.65;
  font-weight: 500;
}

.hp-input-wrap {
  display: flex;
  align-items: center;
}

.hp-exact-input {
  width: 72px;
  text-align: center;
  font-size: 1.1rem;
  font-weight: 700;
  background: rgba(var(--v-theme-surface), 0.95);
  border: 2px solid rgba(var(--v-theme-primary), 0.6);
  border-radius: 8px;
  padding: 4px 6px;
  color: inherit;
  outline: none;
}

.hp-exact-input:focus {
  border-color: rgba(var(--v-theme-primary), 1);
}

.pin-button {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 1;
}

.npc-description {
  display: -webkit-box;
  line-clamp: 3;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
  min-height: 60px;
}

.stat-band {
  display: flex;
  gap: 4px;
}

.stat-cell {
  flex: 1;
  min-width: 32px;
  padding: 4px 2px;
  text-align: center;
  background: rgba(0, 0, 0, 0.2);
  border-radius: 4px;
}

.stat-abbrev {
  font-family: var(--dm-font-brand, 'Cinzel', Georgia, serif);
  font-size: 0.6rem;
  font-weight: 600;
  letter-spacing: 0.05em;
  color: var(--dm-accent, #c9a84c);
  text-transform: uppercase;
  line-height: 1.2;
}

.stat-value {
  font-size: 0.85rem;
  font-weight: 700;
  line-height: 1.2;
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
