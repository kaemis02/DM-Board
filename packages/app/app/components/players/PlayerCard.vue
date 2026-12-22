<template>
  <v-card
    :id="`player-${player.id}`"
    hover
    :variant="player.archived_at ? 'outlined' : undefined"
    :class="['d-flex flex-column player-card', { 'highlighted-card': isHighlighted }]"
    :style="{ height: '100%', cursor: 'pointer', opacity: player.archived_at ? 0.6 : 1 }"
    @click="$emit('view', player)"
    @contextmenu.prevent="quickLink.openContextMenu"
  >
    <!-- Pin Button (top right) -->
    <SharedPinButton
      :entity-id="player.id"
      variant="icon"
      size="small"
      class="pin-button"
      @click.stop
    />

    <!-- Card Header with Image -->
    <div class="d-flex align-start pa-4 pb-3">
      <!-- Avatar (clickable if image exists) -->
      <v-avatar
        :color="player.image_url ? undefined : 'grey-darken-3'"
        size="56"
        class="mr-3 flex-shrink-0 player-avatar"
        :style="player.image_url ? 'cursor: pointer;' : ''"
        @click.stop="player.image_url ? openImagePreview() : null"
      >
        <v-img v-if="player.image_url" :src="`/uploads/${player.image_url}`" cover />
        <v-icon v-else icon="mdi-account-star" size="28" color="grey" />
      </v-avatar>

      <!-- Name & Contact Info -->
      <div class="flex-grow-1" style="min-width: 0">
        <h3 class="player-name mb-2">
          {{ player.name }}
          <v-chip v-if="player.archived_at" size="x-small" color="warning" variant="tonal" class="ml-1">
            {{ $t('common.archived') }}
          </v-chip>
        </h3>

        <!-- Contact Info -->
        <div class="d-flex flex-column" style="gap: 4px">
          <div v-if="player.metadata?.discord" class="text-body-small text-medium-emphasis d-flex align-center">
            <v-icon size="14" class="mr-1">mdi-discord</v-icon>
            {{ player.metadata.discord }}
          </div>
          <div v-if="player.metadata?.email" class="text-body-small text-medium-emphasis d-flex align-center">
            <v-icon size="14" class="mr-1">mdi-email</v-icon>
            {{ player.metadata.email }}
          </div>
          <div v-if="player.metadata?.phone" class="text-body-small text-medium-emphasis d-flex align-center">
            <v-icon size="14" class="mr-1">mdi-phone</v-icon>
            {{ player.metadata.phone }}
          </div>
        </div>
      </div>
    </div>

    <!-- Description (Fixed 3 lines) -->
    <v-card-text class="pt-0 pb-3" style="flex-grow: 0">
      <div class="player-description">
        <p v-if="player.description" class="text-body-medium text-medium-emphasis mb-0">
          {{ player.description }}
        </p>
        <p v-else class="text-body-medium text-disabled mb-0 font-italic">
          {{ $t('common.noDescription') }}
        </p>
      </div>
    </v-card-text>

    <!-- HP quick-edit row -->
    <v-card-text v-if="player.metadata?.hp_max" class="pt-0 pb-2" style="flex-grow: 0">
      <div class="d-flex align-center ga-2">
        <div class="hp-inline-control" @click.stop>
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
              :max="player.metadata.hp_max"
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
            <span class="hp-max">{{ player.metadata.hp_max }}</span>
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
        <!-- HP bar -->
        <div class="hp-bar flex-grow-1">
          <div class="hp-bar-fill" :style="{ width: `${hpPercent}%`, background: hpBarColor }" />
        </div>
      </div>
      <!-- Mana row -->
      <div v-if="player.metadata?.mana_max" class="d-flex align-center ga-2" @click.stop>
        <div class="hp-inline-control">
          <v-btn icon="mdi-minus" size="default" variant="tonal" color="indigo" class="hp-btn" @click.stop="adjustMana(-1)" />
          <div class="hp-display" style="color: #7986cb" @click.stop="openManaEdit">
            <v-icon icon="mdi-water" size="14" class="mr-1" />
            <span class="hp-current">{{ localMana }}</span>
            <span class="hp-sep"> / </span>
            <span class="hp-max">{{ player.metadata.mana_max }}</span>
          </div>
          <v-btn icon="mdi-plus" size="default" variant="tonal" color="indigo" class="hp-btn" @click.stop="adjustMana(1)" />
        </div>
        <div class="hp-bar flex-grow-1">
          <div class="hp-bar-fill" :style="{ width: `${manaPercent}%`, background: '#5c6bc0' }" />
        </div>
      </div>
      <!-- Stamina row -->
      <div v-if="player.metadata?.stamina_max" class="d-flex align-center ga-2" @click.stop>
        <div class="hp-inline-control">
          <v-btn icon="mdi-minus" size="default" variant="tonal" color="teal" class="hp-btn" @click.stop="adjustStamina(-1)" />
          <div class="hp-display" style="color: #26a69a" @click.stop="openStaminaEdit">
            <v-icon icon="mdi-lightning-bolt" size="14" class="mr-1" />
            <span class="hp-current">{{ localStamina }}</span>
            <span class="hp-sep"> / </span>
            <span class="hp-max">{{ player.metadata.stamina_max }}</span>
          </div>
          <v-btn icon="mdi-plus" size="default" variant="tonal" color="teal" class="hp-btn" @click.stop="adjustStamina(1)" />
        </div>
        <div class="hp-bar flex-grow-1">
          <div class="hp-bar-fill" :style="{ width: `${staminaPercent}%`, background: '#26a69a' }" />
        </div>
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

    <!-- Tags footer -->
    <v-card-text v-if="player.tags?.length" class="pt-0 pb-2" style="flex-grow: 0; margin-top: auto">
      <SharedTagPinner :entity-id="player.id" />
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
          <v-list-item prepend-icon="mdi-pencil" :title="$t('common.edit')" @click.stop="$emit('edit', player)" />
          <v-divider />
          <v-list-item
            :prepend-icon="player.archived_at ? 'mdi-package-up' : 'mdi-archive-arrow-down'"
            :title="player.archived_at ? $t('common.unarchive') : $t('common.archive')"
            @click.stop="$emit('archive', player)"
          />
          <v-list-item prepend-icon="mdi-delete" :title="$t('common.delete')" color="error" @click.stop="$emit('delete', player)" />
        </v-list>
      </v-menu>
    </v-card-actions>
  </v-card>

  <!-- Image Preview Dialog -->
  <ImagePreviewDialog
    v-model="showImagePreview"
    :image-url="`/uploads/${player.image_url}`"
    :title="player.name"
    :subtitle="previewSubtitle"
    :download-file-name="player.name"
  />

  <!-- Edit Condition Dialog (kept for potential future use but hidden from menu) -->
  <v-dialog v-model="conditionDialog" max-width="360" @click:outside="conditionDialog = false">
    <v-card>
      <v-card-title class="text-subtitle-1">{{ $t('npcs.editCondition') }}</v-card-title>
      <v-card-text>
        <v-text-field
          v-model="conditionInput"
          :label="$t('npcs.conditionLabel')"
          density="compact"
          clearable
          autofocus
          @keydown.enter="saveCondition"
          @keydown.esc="conditionDialog = false"
        />
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn variant="text" @click="conditionDialog = false">{{ $t('common.cancel') }}</v-btn>
        <v-btn variant="tonal" color="primary" @click="saveCondition">{{ $t('common.save') }}</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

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
import type { Player } from '~~/types/player'
import ImagePreviewDialog from '~/components/shared/ImagePreviewDialog.vue'
import QuickLinkContextMenu from '~/components/shared/QuickLinkContextMenu.vue'
import QuickLinkEntitySelectDialog from '~/components/shared/QuickLinkEntitySelectDialog.vue'
import { getNpcStatusIcon } from '~/utils/npc-icons'

const NPC_STATUS_LIST = [
  'alive', 'dead', 'missing', 'imprisoned', 'unknown', 'undead', 'cursed', 'petrified',
  'polymorphed', 'possessed', 'banished', 'sleeping', 'retired', 'charmed', 'paralyzed',
  'blinded', 'deafened', 'diseased', 'insane', 'exiled', 'hiding', 'traveling', 'unconscious', 'resurrected',
]

interface Props {
  player: Player
  isHighlighted?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  isHighlighted: false,
})

const emit = defineEmits<{
  'view': [player: Player]
  'edit': [player: Player]
  'download': [player: Player]
  'archive': [player: Player]
  'delete': [player: Player]
  'linked': []
  'open-tab': [player: Player, tab: string]
}>()

// HP quick edit
const localHp = ref<number>(props.player.metadata?.hp_current ?? props.player.metadata?.hp_max ?? 0)
const hpEditMode = ref(false)
const hpInputRef = ref<HTMLInputElement | null>(null)
watch(() => props.player.metadata?.hp_current, (v) => {
  if (v != null) localHp.value = v as number
})

const hpPercent = computed(() => {
  const max = props.player.metadata?.hp_max
  if (!max) return 0
  return Math.max(0, Math.min(100, Math.round((localHp.value / (max as number)) * 100)))
})
const hpColor = computed(() => hpPercent.value > 60 ? 'success' : hpPercent.value > 25 ? 'warning' : 'error')
const hpBarColor = computed(() => hpPercent.value > 60 ? '#4caf50' : hpPercent.value > 25 ? '#ff9800' : '#f44336')

function adjustHp(delta: number) {
  const max = (props.player.metadata?.hp_max as number) ?? 999
  localHp.value = Math.max(0, Math.min(max, localHp.value + delta))
  submitHp()
}

function openHpEdit() {
  hpEditMode.value = true
  nextTick(() => hpInputRef.value?.focus())
}

function onHpInputBlur() {
  const max = (props.player.metadata?.hp_max as number) ?? 999
  localHp.value = Math.max(0, Math.min(max, localHp.value || 0))
  hpEditMode.value = false
  submitHp()
}

async function submitHp() {
  try {
    await $fetch(`/api/players/${props.player.id}`, {
      method: 'PATCH',
      body: { metadata: { ...props.player.metadata, hp_current: localHp.value } },
    })
  }
  catch { /* silent */ }
}

// Mana quick edit
const localMana = ref<number>((props.player.metadata?.mana_current as number) ?? (props.player.metadata?.mana_max as number) ?? 0)
watch(() => props.player.metadata?.mana_current, (v) => { if (v != null) localMana.value = Number(v) })
const manaPercent = computed(() => {
  const max = props.player.metadata?.mana_max as number | undefined
  if (!max) return 0
  return Math.max(0, Math.min(100, Math.round((localMana.value / max) * 100)))
})
function adjustMana(delta: number) {
  const max = (props.player.metadata?.mana_max as number) ?? 999
  localMana.value = Math.max(0, Math.min(max, localMana.value + delta))
  submitMana()
}
function openManaEdit() {
  const val = window.prompt('Mana:', String(localMana.value))
  if (val !== null) {
    const parsed = parseInt(val, 10)
    const max = (props.player.metadata?.mana_max as number) ?? 999
    if (!isNaN(parsed)) { localMana.value = Math.max(0, Math.min(max, parsed)); submitMana() }
  }
}
async function submitMana() {
  try { await $fetch(`/api/players/${props.player.id}`, { method: 'PATCH', body: { metadata: { ...props.player.metadata, mana_current: localMana.value } } }) }
  catch { /* silent */ }
}

// Stamina quick edit
const localStamina = ref<number>((props.player.metadata?.stamina_current as number) ?? (props.player.metadata?.stamina_max as number) ?? 0)
watch(() => props.player.metadata?.stamina_current, (v) => { if (v != null) localStamina.value = Number(v) })
const staminaPercent = computed(() => {
  const max = props.player.metadata?.stamina_max as number | undefined
  if (!max) return 0
  return Math.max(0, Math.min(100, Math.round((localStamina.value / max) * 100)))
})
function adjustStamina(delta: number) {
  const max = (props.player.metadata?.stamina_max as number) ?? 999
  localStamina.value = Math.max(0, Math.min(max, localStamina.value + delta))
  submitStamina()
}
function openStaminaEdit() {
  const val = window.prompt('Stamina:', String(localStamina.value))
  if (val !== null) {
    const parsed = parseInt(val, 10)
    const max = (props.player.metadata?.stamina_max as number) ?? 999
    if (!isNaN(parsed)) { localStamina.value = Math.max(0, Math.min(max, parsed)); submitStamina() }
  }
}
async function submitStamina() {
  try { await $fetch(`/api/players/${props.player.id}`, { method: 'PATCH', body: { metadata: { ...props.player.metadata, stamina_current: localStamina.value } } }) }
  catch { /* silent */ }
}

// Status & condition editing
const conditionDialog = ref(false)
const conditionInput = ref('')

function openConditionEdit() {
  conditionInput.value = (props.player.metadata?.condition as string) ?? ''
  conditionDialog.value = true
}

async function saveCondition() {
  conditionDialog.value = false
  try {
    await $fetch(`/api/players/${props.player.id}`, {
      method: 'PATCH',
      body: { metadata: { ...props.player.metadata, condition: conditionInput.value || undefined } },
    })
  }
  catch { /* silent */ }
}

async function setStatus(status: string | null) {
  const meta = { ...props.player.metadata }
  if (status === null) delete (meta as Record<string, unknown>).status
  else (meta as Record<string, unknown>).status = status
  try {
    await $fetch(`/api/players/${props.player.id}`, { method: 'PATCH', body: { metadata: meta } })
  }
  catch { /* silent */ }
}

const { open: openWindow } = useWindowManager()

function openInWindow() {
  openWindow({
    id: `entity-player-${props.player.id}`,
    resourceKey: `entity-player-${props.player.id}`,
    title: props.player.name,
    x: Math.round((import.meta.client ? window.innerWidth : 1366) / 2 - 200),
    y: Math.round((import.meta.client ? window.innerHeight : 768) / 2 - 250),
    width: 400,
    height: 500,
    meta: { entityKind: 'player', entityId: props.player.id },
  })
}

// Quick Link - using composable for all state and handlers
const quickLink = useQuickLink({
  entityId: props.player.id,
  entityName: props.player.name,
  sourceType: 'Player',
  onLinked: () => emit('linked'),
})

// Image Preview State
const showImagePreview = ref(false)

function openImagePreview() {
  if (!props.player.image_url) return
  showImagePreview.value = true
}

// Compact attribute band — shows up to 6 stats from first stat group if present in metadata
const statAttributes = computed(() => {
  type StatAttr = { id?: string, name: string, abbrev?: string, value: number }
  type StatGroup = { attributes?: StatAttr[] }
  const groups = props.player.metadata?.stat_groups as StatGroup[] | undefined
  if (!groups?.length) return [] as StatAttr[]
  return (groups[0]?.attributes ?? []).slice(0, 6) as StatAttr[]
})

// Build subtitle for preview dialog
const previewSubtitle = computed(() => {
  const parts = []
  if (props.player.metadata?.discord) parts.push(props.player.metadata.discord)
  if (props.player.metadata?.email) parts.push(props.player.metadata.email)
  return parts.join(' • ')
})
</script>

<style scoped>
.player-card {
  transition: all 0.3s ease;
  position: relative;
  background: var(--dm-bg-surface) !important;
  min-height: 180px;
}

.player-card:hover {
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3), 0 0 0 1px var(--dm-accent, #c9a84c) !important;
}

.player-name {
  font-family: var(--dm-font-brand, 'Cinzel', Georgia, serif);
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--dm-accent, #c9a84c);
  letter-spacing: 0.02em;
  line-height: 1.2;
}

.player-avatar {
  border: 2px solid var(--dm-accent, #c9a84c);
  box-shadow: 0 0 8px rgba(201, 168, 76, 0.25);
}

.pin-button {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 1;
}

.player-description {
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

.float-btn {
  opacity: 0.6;
  transition: opacity 0.2s;
}

.player-card:hover .float-btn {
  opacity: 1;
}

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

.hp-btn:active { transform: scale(0.92); }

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

.hp-display:hover { background: rgba(255,255,255,0.10); }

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

.hp-input-wrap { display: flex; align-items: center; }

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

.hp-exact-input:focus { border-color: rgba(var(--v-theme-primary), 1); }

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
</style>
