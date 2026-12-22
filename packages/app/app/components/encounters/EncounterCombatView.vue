<template>
  <div>
    <!-- Participant tiles row -->
    <div ref="tilesContainer" class="combat-tiles d-flex align-end ga-3 overflow-x-auto pb-2 mb-4 px-2">
      <!-- Lair Action pseudo-tile (initiative 20) -->
      <div
        v-if="hasLairActions"
        class="combat-tile combat-tile--lair"
        :class="{ 'combat-tile--active': isLairTurn }"
        :title="$t('encounters.lairActionRowHint')"
      >
        <div class="combat-tile__image combat-tile__image--lair d-flex align-center justify-center rounded">
          <v-icon color="deep-orange" size="28">mdi-castle</v-icon>
        </div>
        <div class="combat-tile__name text-center mt-1 text-deep-orange" style="font-size:10px; font-weight:700;">
          {{ $t('encounters.lairActionRow') }}
        </div>
        <div class="text-center" style="font-size:9px; opacity:.7;">{{ $t('encounters.lairActionInitiative') }}</div>
      </div>

      <div
        v-for="(participant, index) in participants"
        :key="participant.id"
        :ref="el => setTileRef(index, el)"
        class="combat-tile"
        :class="{
          'combat-tile--active': index === currentTurnIndex,
          'combat-tile--ko': participant.is_ko,
        }"
        @click="$emit('selectParticipant', index)"
      >
        <div class="combat-tile__image">
          <v-img
            v-if="participant.entity_image"
            :src="`/uploads/${participant.entity_image}`"
            cover
            class="rounded"
          />
          <v-avatar v-else :color="getAvatarColor(participant.entity_type)" class="w-100 h-100 rounded">
            <v-icon :size="index === currentTurnIndex ? 40 : 28">{{ getEntityIcon(participant.entity_type) }}</v-icon>
          </v-avatar>
          <div v-if="participant.is_ko" class="combat-tile__ko-overlay rounded d-flex align-center justify-center">
            <v-icon color="error" size="32">mdi-skull</v-icon>
          </div>
          <div v-if="participant.initiative != null" class="combat-tile__initiative">
            {{ participant.initiative }}
          </div>
          <v-btn
            v-if="participant.entity_id"
            icon="mdi-eye"
            variant="flat"
            class="combat-tile__view combat-tile__btn"
            @click.stop="openPreview(participant)"
          />
          <v-btn
            v-else-if="participant.monster_id"
            icon="mdi-information-outline"
            variant="flat"
            class="combat-tile__view combat-tile__btn"
            @click.stop="openMonsterInfo(participant)"
          />
          <v-btn
            icon="mdi-close"
            variant="flat"
            color="error"
            class="combat-tile__remove combat-tile__btn"
            @click.stop="confirmRemove(participant)"
          />
        </div>
        <div class="combat-tile__name text-body-small text-center text-truncate mt-1">
          {{ participant.display_name }}
          <span v-if="participant.duplicate_index > 0">({{ participant.duplicate_index + 1 }})</span>
        </div>
        <div class="combat-tile__hp mt-1">
          <v-progress-linear
            :model-value="participant.max_hp > 0 ? (participant.current_hp / participant.max_hp) * 100 : 0"
            :color="hpColor(participant)"
            height="6"
            rounded
          />
          <div class="text-center" style="font-size: 10px;">
            {{ participant.current_hp }}/{{ participant.max_hp }}
            <span v-if="participant.temp_hp > 0" class="text-info">(+{{ participant.temp_hp }})</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Lair Action turn panel -->
    <v-card v-if="isLairTurn && hasLairActions" variant="tonal" color="deep-orange" class="mb-3">
      <v-card-text class="d-flex align-center ga-3">
        <v-icon color="deep-orange" size="40">mdi-castle</v-icon>
        <div>
          <div class="text-headline-small">{{ $t('encounters.lairTurnTitle') }}</div>
          <div class="text-body-medium text-medium-emphasis">{{ $t('encounters.lairTurnDesc') }}</div>
        </div>
      </v-card-text>
    </v-card>

    <!-- Active participant: tactical cockpit -->
    <template v-if="activeParticipant && !isLairTurn">
      <div class="combat-cockpit">
        <v-card variant="outlined" class="combat-cockpit__identity">
          <v-card-text class="py-3">
            <div class="d-flex align-center ga-3 flex-wrap">
              <v-avatar :color="getAvatarColor(activeParticipant.entity_type)" size="52">
                <v-img v-if="activeParticipant.entity_image" :src="'/uploads/' + activeParticipant.entity_image" />
                <v-icon v-else size="28">{{ getEntityIcon(activeParticipant.entity_type) }}</v-icon>
              </v-avatar>
              <div class="combat-cockpit__name-block">
                <div class="text-headline-small">{{ activeParticipant.display_name }} <span v-if="activeParticipant.duplicate_index > 0" class="text-medium-emphasis">({{ activeParticipant.duplicate_index + 1 }})</span></div>
                <div class="d-flex flex-wrap ga-1 mt-1">
                  <v-chip size="x-small" variant="tonal">{{ activeParticipant.entity_type || 'Participant' }}</v-chip>
                  <v-chip v-if="activeParticipant.initiative != null" size="x-small" variant="tonal" color="info" prepend-icon="mdi-lightning-bolt">{{ activeParticipant.initiative }}</v-chip>
                  <v-chip v-if="activeParticipant.is_ko" size="x-small" color="error" prepend-icon="mdi-skull">{{ $t('encounters.ko') }}</v-chip>
                </div>
              </div>
              <v-spacer />
            <v-chip v-if="activeConditionCount + activeCustomEffects.length" size="x-small" variant="outlined" class="text-medium-emphasis">{{ activeConditionCount + activeCustomEffects.length }} active effects</v-chip>
            </div>
          </v-card-text>
        </v-card>

        <div class="combat-cockpit__grid">
          <v-card variant="outlined" class="combat-panel combat-panel--life">
            <v-card-text class="py-3">
              <div class="combat-section-label">{{ $t('encounters.sectionHp') }}</div>
              <div class="d-flex align-center ga-2 flex-wrap">
                <v-text-field v-model.number="liveCurrentHp" type="number" density="compact" variant="outlined" hide-details :label="$t('encounters.hp')" style="max-width:90px;" />
                <span class="text-headline-small">/</span>
                <v-text-field v-model.number="liveMaxHp" type="number" density="compact" variant="outlined" hide-details label="Max" style="max-width:90px;" />
                <div v-if="activeParticipant.temp_hp > 0" class="text-info text-body-small">(+{{ activeParticipant.temp_hp }} {{ $t('encounters.tempHp') }})</div>
                <v-spacer />
                <v-btn :prepend-icon="activeParticipant.is_ko ? 'mdi-skull' : 'mdi-skull'" :color="activeParticipant.is_ko ? 'error' : 'default'" variant="tonal" size="small" @click="onToggleKo">KO</v-btn>
              </div>
              <v-progress-linear :model-value="liveHpPct" :color="liveHpColor" height="8" rounded class="my-2" />
              <div class="d-flex align-center ga-2 flex-wrap">
                <v-text-field v-model.number="hpAmount" type="number" density="compact" variant="outlined" hide-details min="0" :placeholder="$t('encounters.damage')" style="max-width:96px;" @keydown.enter="onDamage" />
                <v-btn color="error" variant="tonal" prepend-icon="mdi-sword" size="small" :disabled="!hpAmount" @click="onDamage">{{ $t('encounters.damage') }}</v-btn>
                <v-btn color="success" variant="tonal" prepend-icon="mdi-heart" size="small" :disabled="!hpAmount" @click="onHeal">{{ $t('encounters.heal') }}</v-btn>
                <v-spacer />
                <div class="d-flex align-center ga-1"><v-icon size="14" color="info">mdi-shield-plus</v-icon><span class="text-body-small text-medium-emphasis">{{ $t('encounters.tempShort') }}</span><v-text-field v-model.number="liveTempHp" type="number" density="compact" variant="outlined" hide-details min="0" style="max-width:70px;" @change="onTempHpChange" /></div>
              </div>
            </v-card-text>
          </v-card>

          <v-card variant="outlined" class="combat-panel combat-panel--actions">
            <v-card-text class="py-3">
              <div class="combat-section-label"><v-icon size="14" color="error" class="mr-1">mdi-sword</v-icon>{{ $t('encounters.attack') }}</div>
              <div class="d-flex align-center ga-2 flex-wrap">
                <v-select v-model="attackTargetId" :items="otherParticipantItems" :label="$t('encounters.attackTarget')" density="compact" variant="outlined" hide-details style="min-width:150px; max-width:210px;" />
                <v-text-field v-model.number="attackDamageAmount" type="number" :label="$t('encounters.damage')" density="compact" variant="outlined" hide-details min="0" style="max-width:90px;" @keydown.enter="applyAttackDamage" />
                <v-btn color="error" variant="tonal" prepend-icon="mdi-sword" size="small" :disabled="!attackTargetId || !attackDamageAmount" @click="applyAttackDamage">{{ $t('encounters.damage') }}</v-btn>
                <v-btn color="info" variant="tonal" prepend-icon="mdi-dice-d20" size="small" @click="rollAttackD20">d20</v-btn>
                <span v-if="lastAttackRoll !== null" class="text-body-medium font-weight-bold text-info">= {{ lastAttackRoll }}</span>
              </div>
              <div class="combat-panel__hint text-body-small text-medium-emphasis mt-2">{{ $t('encounters.attackHint') }}</div>
            </v-card-text>
          </v-card>
        </div>

        <v-expansion-panels variant="accordion" class="combat-cockpit__secondary" multiple>
          <v-expansion-panel value="conditions">
            <v-expansion-panel-title><v-icon size="18" class="mr-2">mdi-flask-outline</v-icon>{{ $t('encounters.conditionsEffects') }}<template #actions><v-chip v-if="activeConditionCount + activeCustomEffects.length" size="x-small" variant="tonal">{{ activeConditionCount + activeCustomEffects.length }}</v-chip></template></v-expansion-panel-title>
            <v-expansion-panel-text>
              <div class="d-flex flex-wrap ga-1 mb-2"><v-chip v-for="cond in activeConditions" :key="cond.key" size="small" :prepend-icon="cond.icon" :color="cond.color" variant="tonal">{{ cond.name }}</v-chip><v-chip v-for="effect in activeCustomEffects" :key="effect.id" size="small" :color="effectColor(effect)" :prepend-icon="effectIcon(effect)" variant="tonal">{{ effect.name }}</v-chip><span v-if="!activeConditionCount && !activeCustomEffects.length" class="text-body-small text-medium-emphasis">{{ $t('encounters.noActiveConditionsEffects') }}</span></div>
              <div class="d-flex flex-wrap ga-1 align-center"><v-btn size="x-small" variant="text" :append-icon="showConditionPicker ? 'mdi-chevron-up' : 'mdi-chevron-down'" @click="showConditionPicker = !showConditionPicker">{{ $t('encounters.conditions') }}</v-btn><v-btn size="x-small" variant="tonal" prepend-icon="mdi-plus" @click="showEffectInput = !showEffectInput">{{ $t('encounters.addEffect') }}</v-btn></div>
              <div v-if="showConditionPicker" class="d-flex flex-wrap ga-1 mt-2"><v-tooltip v-for="cond in CONDITIONS" :key="cond.key" location="top" max-width="260"><template #activator="{ props: tp }"><v-chip v-bind="tp" size="x-small" :prepend-icon="cond.icon" :color="isConditionActive(cond.key) ? cond.color : 'default'" :variant="isConditionActive(cond.key) ? 'tonal' : 'outlined'" class="cursor-pointer" @click="toggleCondition(cond)">{{ cond.name }}</v-chip></template><span>{{ cond.name }}: {{ cond.desc }}</span></v-tooltip></div>
              <div v-if="showEffectInput" class="d-flex align-center ga-2 mt-2 flex-wrap"><v-text-field v-model="newEffectName" :label="$t('encounters.effectName')" density="compact" variant="outlined" hide-details style="max-width:160px;" @keydown.enter="onAddEffect" /><v-select v-model="newEffectDuration" :items="durationTypes" density="compact" variant="outlined" hide-details style="max-width:150px;" /><v-text-field v-if="newEffectDuration === 'rounds'" v-model.number="newEffectRounds" type="number" :label="$t('encounters.rounds')" density="compact" variant="outlined" hide-details min="1" style="max-width:70px;" /><v-btn icon="mdi-check" size="small" color="primary" variant="tonal" :disabled="!newEffectName.trim()" @click="onAddEffect" /></div>
            </v-expansion-panel-text>
          </v-expansion-panel>
          <v-expansion-panel value="legendary">
            <v-expansion-panel-title><v-icon icon="mdi-star" size="18" color="amber" class="mr-2" />{{ $t('encounters.legendaryActions') }}</v-expansion-panel-title>
            <v-expansion-panel-text><template v-if="activeParticipant.legendary_actions_max > 0 || showLegendarySetup"><div class="d-flex align-center ga-2"><span class="text-body-small font-weight-medium">{{ $t('encounters.legendaryAvailable') }}</span><div class="d-flex ga-1 ml-auto"><v-btn v-for="i in activeParticipant.legendary_actions_max" :key="i" :icon="i <= activeParticipant.legendary_actions_current ? 'mdi-star' : 'mdi-star-outline'" :color="i <= activeParticipant.legendary_actions_current ? 'amber' : 'default'" size="x-small" variant="text" @click="onSpendLegendaryAction(i)" /><v-btn icon="mdi-cog-outline" size="x-small" variant="text" @click="showLegendarySetup = !showLegendarySetup" /></div></div><div v-if="showLegendarySetup" class="d-flex align-center ga-2 mt-2 flex-wrap"><v-text-field v-model.number="legendaryMax" type="number" min="0" max="10" density="compact" variant="outlined" hide-details :label="$t('encounters.legendaryMax')" style="max-width:120px;" /><v-btn size="small" color="primary" variant="tonal" @click="onSaveLegendaryMax">{{ $t('common.save') }}</v-btn><v-btn size="small" variant="text" @click="onResetLegendaryActions">{{ $t('encounters.legendaryReset') }}</v-btn></div></template><v-btn v-else size="small" variant="text" prepend-icon="mdi-plus" @click="showLegendarySetup = true">{{ $t('encounters.addLegendaryActions') }}</v-btn></v-expansion-panel-text>
          </v-expansion-panel>
          <v-expansion-panel value="notes">
            <v-expansion-panel-title><v-icon size="18" class="mr-2">mdi-note-text-outline</v-icon>{{ $t('encounters.notes') }}</v-expansion-panel-title>
            <v-expansion-panel-text><v-textarea :model-value="activeParticipant.notes || ''" :label="$t('encounters.notes')" density="compact" variant="outlined" hide-details rows="3" auto-grow @blur="onNotesBlur" /></v-expansion-panel-text>
          </v-expansion-panel>
        </v-expansion-panels>
      </div>
    </template>

    <SharedEntityPreviewDialog
      v-model="showPreviewDialog"
      :entity-type="previewEntityType"
      :entity-id="previewEntityId"
    />

    <!-- Remove confirmation dialog -->
    <v-dialog v-model="showRemoveDialog" max-width="400">
      <v-card>
        <v-card-title>{{ $t('encounters.removeParticipant') }}</v-card-title>
        <v-card-text>
          {{ $t('encounters.removeParticipantConfirm', { name: removeTarget?.display_name }) }}
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="showRemoveDialog = false">{{ $t('common.cancel') }}</v-btn>
          <v-btn color="error" variant="flat" @click="doRemove">{{ $t('encounters.removeParticipant') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Monster info dialog -->
    <v-dialog v-model="showMonsterInfoDialog" max-width="380">
      <v-card v-if="monsterInfoParticipant">
        <v-card-title class="d-flex align-center ga-2">
          <v-icon>mdi-skull</v-icon>
          {{ monsterInfoParticipant.display_name }}
          <span v-if="monsterInfoParticipant.duplicate_index > 0" class="text-medium-emphasis">({{ monsterInfoParticipant.duplicate_index + 1 }})</span>
        </v-card-title>
        <v-card-text>
          <div class="d-flex flex-wrap ga-2 mb-3">
            <v-chip v-if="monsterInfoParticipant.monster_cr" size="small" color="orange" variant="tonal" prepend-icon="mdi-shield">CR {{ monsterInfoParticipant.monster_cr }}</v-chip>
            <v-chip v-if="monsterInfoParticipant.monster_type" size="small" variant="tonal">{{ monsterInfoParticipant.monster_type }}</v-chip>
          </div>
          <div class="d-flex ga-4">
            <div>
              <div class="text-body-small text-medium-emphasis">HP</div>
              <div class="text-headline-small">{{ monsterInfoParticipant.current_hp }} / {{ monsterInfoParticipant.max_hp }}</div>
            </div>
            <div v-if="monsterInfoParticipant.monster_ac || monsterInfoParticipant.monster_ac === 0">
              <div class="text-body-small text-medium-emphasis">AC</div>
              <div class="text-headline-small">{{ monsterInfoParticipant.monster_ac }}</div>
            </div>
            <div v-if="monsterInfoParticipant.initiative != null">
              <div class="text-body-small text-medium-emphasis">INI</div>
              <div class="text-headline-small">{{ monsterInfoParticipant.initiative }}</div>
            </div>
          </div>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="flat" color="primary" @click="showMonsterInfoDialog = false">{{ $t('common.close') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Concentration check dialog -->
    <v-dialog v-model="showConcentrationCheck" max-width="420" persistent>
      <v-card>
        <v-card-title class="d-flex align-center ga-2">
          <v-icon color="purple">mdi-head-flash</v-icon>
          {{ $t('encounters.concentrationCheck') }}
        </v-card-title>
        <v-card-text>
          {{ $t('encounters.concentrationCheckDesc', {
            name: concentrationTarget?.display_name ?? '',
            amount: lastDamageAmount,
            dc: concentrationDC,
          }) }}
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn color="error" variant="tonal" prepend-icon="mdi-head-flash-outline" @click="onConcentrationResult(false)">
            {{ $t('encounters.concentrationLost') }}
          </v-btn>
          <v-btn color="success" variant="flat" prepend-icon="mdi-check" @click="onConcentrationResult(true)">
            {{ $t('encounters.concentrationMaintained') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup lang="ts">
import type { EncounterEffect, EncounterParticipant } from '~~/types/encounter'

const { t, tm } = useI18n()
const encounterStore = useEncounterStore()
const snackbarStore = useSnackbarStore()

const props = defineProps<{
  participants: EncounterParticipant[]
  currentTurnIndex: number
  encounterId: number
  hasLairActions?: boolean
  isLairTurn?: boolean
}>()

const emit = defineEmits<{
  selectParticipant: [index: number]
  updateParticipant: [participantId: number, updates: Partial<EncounterParticipant>]
  removeParticipant: [participantId: number]
}>()

interface Condition {
  key: string
  name: string
  desc: string
  icon: string
  color: string
}

const CONDITIONS = computed<Condition[]>(() => {
  const list = tm('encounters.conditionList') as Record<string, { name: string, desc: string }>
  const icons: Record<string, string> = {
    blinded: 'mdi-eye-off',
    charmed: 'mdi-heart',
    deafened: 'mdi-ear-hearing-off',
    exhaustion: 'mdi-battery-low',
    frightened: 'mdi-emoticon-scared',
    grappled: 'mdi-arm-flex',
    incapacitated: 'mdi-cancel',
    invisible: 'mdi-eye-off-outline',
    paralyzed: 'mdi-human-wheelchair',
    petrified: 'mdi-diamond-stone',
    poisoned: 'mdi-biohazard',
    prone: 'mdi-human-male',
    restrained: 'mdi-handcuffs',
    stunned: 'mdi-lightning-bolt',
    unconscious: 'mdi-sleep',
  }
  const colors: Record<string, string> = {
    blinded: 'grey', charmed: 'pink', deafened: 'blue-grey', exhaustion: 'brown',
    frightened: 'deep-orange', grappled: 'teal', incapacitated: 'red', invisible: 'indigo',
    paralyzed: 'yellow', petrified: 'grey-darken-2', poisoned: 'green', prone: 'orange',
    restrained: 'cyan', stunned: 'amber', unconscious: 'purple',
  }
  return Object.entries(list).map(([key, val]) => ({
    key,
    name: val.name,
    desc: val.desc,
    icon: icons[key] || 'mdi-alert-circle',
    color: colors[key] || 'default',
  }))
})

const hpAmount = ref<number | undefined>()
const showEffectInput = ref(false)
const showConditionPicker = ref(false)
const showPreviewDialog = ref(false)
const previewEntityType = ref<'npc' | 'player'>('npc')
const previewEntityId = ref<number | null>(null)
const showMonsterInfoDialog = ref(false)
const monsterInfoParticipant = ref<EncounterParticipant | null>(null)

const showAttackSection = ref(false)
const attackTargetId = ref<number | null>(null)
const attackDamageAmount = ref<number | undefined>()
const lastAttackRoll = ref<number | null>(null)

const otherParticipantItems = computed(() =>
  props.participants
    .filter(p => p.id !== activeParticipant.value?.id)
    .map(p => ({
      title: p.display_name + (p.duplicate_index > 0 ? ` (${p.duplicate_index + 1})` : ''),
      value: p.id,
    })),
)

function rollAttackD20() {
  lastAttackRoll.value = Math.floor(Math.random() * 20) + 1
}

function applyAttackDamage() {
  if (!attackTargetId.value || !attackDamageAmount.value) return
  const target = props.participants.find(p => p.id === attackTargetId.value)
  if (!target) return
  const newHp = Math.max(0, target.current_hp - attackDamageAmount.value)
  emit('updateParticipant', attackTargetId.value, { current_hp: newHp, is_ko: newHp === 0 || target.is_ko })
  attackDamageAmount.value = undefined
}

const newEffectName = ref('')
const newEffectDuration = ref('infinite')
const newEffectRounds = ref(1)
const showRemoveDialog = ref(false)
const removeTarget = ref<EncounterParticipant | null>(null)
const liveTempHp = ref(0)
const showConcentrationCheck = ref(false)
const concentrationTarget = ref<EncounterParticipant | null>(null)
const concentrationDC = ref(10)
const lastDamageAmount = ref(0)

const durationTypes = computed(() => [
  { title: t('encounters.durationInfinite'), value: 'infinite' },
  { title: t('encounters.durationRounds'), value: 'rounds' },
  { title: t('encounters.durationConcentration'), value: 'concentration' },
])
const tileRefs = new Map<number, HTMLElement>()

const activeParticipant = computed(() => props.participants[props.currentTurnIndex] ?? null)

// Live HP tracking for progress bar
const liveCurrentHp = ref(0)
const liveMaxHp = ref(0)

watch(activeParticipant, (p) => {
  liveCurrentHp.value = p?.current_hp ?? 0
  liveMaxHp.value = p?.max_hp ?? 0
  liveTempHp.value = p?.temp_hp ?? 0
}, { immediate: true, deep: true })

const liveHpPct = computed(() => liveMaxHp.value > 0 ? (liveCurrentHp.value / liveMaxHp.value) * 100 : 0)
const liveHpColor = computed(() => {
  if (liveMaxHp.value === 0) return 'grey'
  const pct = liveCurrentHp.value / liveMaxHp.value
  if (pct > 0.5) return 'success'
  if (pct > 0.25) return 'warning'
  return 'error'
})

function setTileRef(index: number, el: unknown) {
  if (el instanceof HTMLElement) {
    tileRefs.set(index, el)
  }
}

// Scroll active tile into view on turn change
watch(() => props.currentTurnIndex, () => {
  scrollActiveTile()
}, { immediate: true })

function scrollActiveTile() {
  nextTick(() => {
    const el = tileRefs.get(props.currentTurnIndex)
    el?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' })
  })
}

function hpColor(p: EncounterParticipant): string {
  if (p.max_hp === 0) return 'grey'
  const pct = p.current_hp / p.max_hp
  if (pct > 0.5) return 'success'
  if (pct > 0.25) return 'warning'
  return 'error'
}

function onDamage() {
  if (!hpAmount.value || !activeParticipant.value) return
  const p = activeParticipant.value
  const damageAmount = hpAmount.value
  let remaining = damageAmount
  let newTempHp = p.temp_hp
  let newCurrentHp = p.current_hp

  if (newTempHp > 0) {
    if (remaining <= newTempHp) {
      newTempHp -= remaining
      remaining = 0
    }
    else {
      remaining -= newTempHp
      newTempHp = 0
    }
  }
  newCurrentHp = Math.max(0, newCurrentHp - remaining)

  emit('updateParticipant', p.id, {
    current_hp: newCurrentHp,
    temp_hp: newTempHp,
    is_ko: newCurrentHp === 0 || p.is_ko,
  })
  liveTempHp.value = newTempHp
  hpAmount.value = undefined

  // Concentration reminder
  const hasConcentration = p.effects?.some(e => e.duration_type === 'concentration')
  if (hasConcentration && damageAmount > 0) {
    lastDamageAmount.value = damageAmount
    concentrationDC.value = Math.max(10, Math.floor(damageAmount / 2))
    concentrationTarget.value = p
    showConcentrationCheck.value = true
  }
}

function onTempHpChange() {
  if (!activeParticipant.value) return
  emit('updateParticipant', activeParticipant.value.id, { temp_hp: Math.max(0, liveTempHp.value || 0) })
}

function isConditionActive(key: string): boolean {
  return activeParticipant.value?.effects?.some(e => e.name === CONDITIONS.value.find(c => c.key === key)?.name) ?? false
}

const activeConditions = computed(() =>
  CONDITIONS.value.filter(c => isConditionActive(c.key)),
)
const activeConditionCount = computed(() => activeConditions.value.length)
const activeCustomEffects = computed(() => {
  const conditionNames = new Set(CONDITIONS.value.map(condition => condition.name))
  return (activeParticipant.value?.effects ?? []).filter(effect => !conditionNames.has(effect.name))
})

async function toggleCondition(cond: Condition) {
  if (!activeParticipant.value) return
  const existing = activeParticipant.value.effects?.find(e => e.name === cond.name)
  if (existing) {
    await onRemoveEffect(existing.id)
  }
  else {
    await encounterStore.addEffect(props.encounterId, activeParticipant.value.id, {
      name: cond.name,
      duration_type: 'infinite',
      duration_rounds: null,
    })
  }
}

async function onConcentrationResult(maintained: boolean) {
  showConcentrationCheck.value = false
  if (!maintained && concentrationTarget.value) {
    const concentrationEffect = concentrationTarget.value.effects?.find(e => e.duration_type === 'concentration')
    if (concentrationEffect) {
      await encounterStore.removeEffect(props.encounterId, concentrationTarget.value.id, concentrationEffect.id)
    }
    snackbarStore.warning(t('encounters.concentrationLost'))
  }
  else if (maintained) {
    snackbarStore.success(t('encounters.concentrationMaintained'))
  }
  concentrationTarget.value = null
}

function onHeal() {
  if (!hpAmount.value || !activeParticipant.value) return
  const p = activeParticipant.value
  const newHp = Math.min(p.max_hp, p.current_hp + hpAmount.value)
  emit('updateParticipant', p.id, { current_hp: newHp, is_ko: false })
  hpAmount.value = undefined
}

function onToggleKo() {
  if (!activeParticipant.value) return
  const newKo = !activeParticipant.value.is_ko
  const updates: Partial<EncounterParticipant> = { is_ko: newKo }
  if (newKo) {
    updates.current_hp = 0
    liveCurrentHp.value = 0
  }
  emit('updateParticipant', activeParticipant.value.id, updates)
}

// Debounced save for HP fields — saves on every change, not just blur
let hpSaveTimer: ReturnType<typeof setTimeout> | null = null

watch(liveCurrentHp, (val) => {
  if (!activeParticipant.value || val === activeParticipant.value.current_hp) return
  if (hpSaveTimer) clearTimeout(hpSaveTimer)
  hpSaveTimer = setTimeout(() => {
    if (!activeParticipant.value) return
    emit('updateParticipant', activeParticipant.value.id, { current_hp: val || 0, is_ko: (val || 0) === 0 || activeParticipant.value.is_ko })
  }, 300)
})

watch(liveMaxHp, (val) => {
  if (!activeParticipant.value || val === activeParticipant.value.max_hp) return
  if (hpSaveTimer) clearTimeout(hpSaveTimer)
  hpSaveTimer = setTimeout(() => {
    if (!activeParticipant.value) return
    const updates: Partial<EncounterParticipant> = { max_hp: val || 0 }
    if (activeParticipant.value.current_hp > (val || 0)) {
      updates.current_hp = val || 0
      liveCurrentHp.value = val || 0
    }
    emit('updateParticipant', activeParticipant.value.id, updates)
  }, 300)
})

function onNotesBlur(event: FocusEvent) {
  if (!activeParticipant.value) return
  const val = (event.target as HTMLTextAreaElement)?.value || ''
  if (val !== (activeParticipant.value.notes || '')) {
    emit('updateParticipant', activeParticipant.value.id, { notes: val || null })
  }
}

async function onAddEffect() {
  if (!newEffectName.value.trim() || !activeParticipant.value) return
  await encounterStore.addEffect(props.encounterId, activeParticipant.value.id, {
    name: newEffectName.value.trim(),
    duration_type: newEffectDuration.value,
    duration_rounds: newEffectDuration.value === 'rounds' ? newEffectRounds.value : null,
  })
  newEffectName.value = ''
  newEffectDuration.value = 'infinite'
  newEffectRounds.value = 1
  showEffectInput.value = false
}

async function onRemoveEffect(effectId: number) {
  if (!activeParticipant.value) return
  await encounterStore.removeEffect(props.encounterId, activeParticipant.value.id, effectId)
}

function effectColor(e: EncounterEffect): string {
  if (e.duration_type === 'concentration') return 'purple'
  if (e.duration_type === 'rounds') return 'orange'
  const condColors: Record<string, string> = {
    blinded: 'grey', charmed: 'pink', deafened: 'blue-grey', exhaustion: 'brown',
    frightened: 'deep-orange', grappled: 'teal', incapacitated: 'red', invisible: 'indigo',
    paralyzed: 'yellow-darken-1', petrified: 'grey-darken-2', poisoned: 'green', prone: 'orange',
    restrained: 'cyan', stunned: 'amber', unconscious: 'purple-darken-2',
  }
  const nameKey = e.name.toLowerCase().replace(/[^a-z]/g, '')
  return condColors[nameKey] || 'primary'
}

function effectIcon(e: EncounterEffect): string {
  if (e.duration_type === 'concentration') return 'mdi-head-flash'
  if (e.duration_type === 'rounds') return 'mdi-timer-sand'
  return 'mdi-star'
}

function confirmRemove(participant: EncounterParticipant) {
  removeTarget.value = participant
  showRemoveDialog.value = true
}

function doRemove() {
  if (removeTarget.value) {
    emit('removeParticipant', removeTarget.value.id)
  }
  showRemoveDialog.value = false
  removeTarget.value = null
}

function openPreview(participant: EncounterParticipant) {
  previewEntityType.value = participant.entity_type === 'Player' ? 'player' : 'npc'
  previewEntityId.value = participant.entity_id
  showPreviewDialog.value = true
}

function openMonsterInfo(participant: EncounterParticipant) {
  monsterInfoParticipant.value = participant
  showMonsterInfoDialog.value = true
}

function getEntityIcon(type?: string): string {
  const icons: Record<string, string> = {
    NPC: 'mdi-account',
    Player: 'mdi-account-star',
  }
  return icons[type || ''] || 'mdi-help'
}

function getAvatarColor(type?: string): string {
  const colors: Record<string, string> = {
    NPC: 'blue-lighten-4',
    Player: 'cyan-lighten-4',
  }
  return colors[type || ''] || 'grey-lighten-3'
}

// Legendary Actions
const showLegendarySetup = ref(false)
const legendaryMax = ref(0)

watch(activeParticipant, (p) => {
  if (p) legendaryMax.value = p.legendary_actions_max ?? 0
  showLegendarySetup.value = false
}, { immediate: true })

function onSpendLegendaryAction(i: number) {
  if (!activeParticipant.value) return
  const p = activeParticipant.value
  const current = p.legendary_actions_current ?? 0
  // Toggle: clicking pip i sets current to i if was lower, or i-1 if already at i (spend one less)
  const newVal = current === i ? i - 1 : i
  emit('updateParticipant', p.id, { legendary_actions_current: Math.max(0, newVal) })
}

function onSaveLegendaryMax() {
  if (!activeParticipant.value) return
  const max = Math.max(0, Math.min(10, legendaryMax.value ?? 0))
  emit('updateParticipant', activeParticipant.value.id, {
    legendary_actions_max: max,
    legendary_actions_current: max,
  })
  showLegendarySetup.value = false
}

function onResetLegendaryActions() {
  if (!activeParticipant.value) return
  emit('updateParticipant', activeParticipant.value.id, {
    legendary_actions_current: activeParticipant.value.legendary_actions_max ?? 0,
  })
}
</script>

<style scoped>
.combat-cockpit { display:flex; flex-direction:column; gap:12px; }
.combat-cockpit__identity { border-color:rgba(var(--v-theme-primary),0.55) !important; }
.combat-cockpit__name-block { min-width:180px; }
.combat-cockpit__status-list { max-width:52%; }
.combat-cockpit__grid { display:grid; grid-template-columns:minmax(0,1.2fr) minmax(320px,0.8fr); gap:12px; }
.combat-panel { min-width:0; }
.combat-panel__hint { opacity:0.72; }
.combat-cockpit__secondary { border:1px solid rgba(var(--v-theme-on-surface),0.12); border-radius:8px; overflow:hidden; }
.combat-detail-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(100px,1fr)); gap:12px; }
.combat-detail-grid > div { display:flex; flex-direction:column; gap:2px; }
@media (max-width:900px) { .combat-cockpit__grid { grid-template-columns:1fr; } .combat-cockpit__status-list { max-width:100%; width:100%; justify-content:flex-start !important; } }

.combat-section-label {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: rgba(var(--v-theme-on-surface), 0.5);
  margin-bottom: 8px;
  display: flex;
  align-items: center;
}
.combat-tiles {
  padding: 12px 4px;
}

.combat-tile {
  flex-shrink: 0;
  width: 80px;
  cursor: pointer;
  transition: all 0.3s ease;
  opacity: 0.7;
}

.combat-tile--active {
  width: 120px;
  opacity: 1;
  margin: 0 4px;
  z-index: 1;
}

.combat-tile--ko {
  opacity: 0.4;
}

.combat-tile--active.combat-tile--ko {
  opacity: 0.6;
}

.combat-tile__image {
  position: relative;
  aspect-ratio: 1;
  overflow: visible;
  border-radius: 8px;
  border: 2px solid transparent;
}

.combat-tile__image > .v-img,
.combat-tile__image > .v-avatar {
  overflow: hidden;
  border-radius: 6px;
}

.combat-tile--active .combat-tile__image {
  border-color: rgb(var(--v-theme-primary));
  box-shadow: 0 0 12px rgba(var(--v-theme-primary), 0.4);
}

.combat-tile__ko-overlay {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
}

.combat-tile__initiative {
  position: absolute;
  top: -6px;
  right: -6px;
  min-width: 24px;
  height: 24px;
  padding: 0 5px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-on-primary));
  font-size: 12px;
  font-weight: 700;
  line-height: 1;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.3);
  z-index: 2;
}

.combat-tile__btn {
  width: 28px !important;
  height: 28px !important;
  font-size: 16px;
}

.combat-tile__view {
  position: absolute;
  bottom: 2px;
  left: 2px;
  opacity: 0;
  transition: opacity 0.2s;
}

.combat-tile__remove {
  position: absolute;
  top: 2px;
  left: 2px;
  opacity: 0;
  transition: opacity 0.2s;
}

.combat-tile:hover .combat-tile__view,
.combat-tile:hover .combat-tile__remove {
  opacity: 0.8;
}

.combat-tile__name {
  max-width: 100%;
  font-weight: 500;
}

.combat-tile--active .combat-tile__name {
  color: rgb(var(--v-theme-primary));
  font-weight: 700;
}

.combat-tile--lair {
  opacity: 0.85;
  cursor: default;
  flex-shrink: 0;
  width: 72px;
}

.combat-tile__image--lair {
  border: 2px dashed rgb(var(--v-theme-deep-orange));
  background: rgba(255, 87, 34, 0.08);
}
</style>
