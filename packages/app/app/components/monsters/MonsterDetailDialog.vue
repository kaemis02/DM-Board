<template>
  <v-dialog v-model="open" max-width="680" scrollable>
    <v-card v-if="loading">
      <v-card-text class="d-flex justify-center pa-8"><v-progress-circular indeterminate /></v-card-text>
    </v-card>
    <v-card v-else-if="monster">
      <v-card-title class="d-flex align-center ga-2 pb-1">
        <v-icon :icon="monsterTypeIcon(monster.type)" color="orange" size="20" />
        <span class="text-h6">{{ monster.name }}</span>
        <v-chip v-if="monster.cr" size="x-small" color="orange" variant="tonal">{{ rankLabel }} {{ monster.cr }}</v-chip>
        <v-spacer />
        <v-btn icon="mdi-close" variant="text" size="small" @click="open = false" />
      </v-card-title>
      <v-card-text class="pt-1">
        <div class="text-body-2 text-medium-emphasis mb-3">
          {{ [monster.size, typeof monster.type === 'object' ? monster.type?.name : monster.type, monster.alignment].filter(Boolean).join(' · ') }}
        </div>

        <!-- System-specific combat values -->
        <div class="d-flex flex-wrap ga-4 mb-3">
          <div v-if="monster.ac != null"><span class="stat-label">{{ isSavageWorlds ? 'Parry' : 'AC' }} </span>{{ monster.ac }}</div>
          <div v-if="monster.hp != null"><span class="stat-label">{{ isSavageWorlds ? 'Toughness' : 'HP' }} </span>{{ monster.hp }}<span v-if="monster.hp_desc" class="text-medium-emphasis text-body-2"> ({{ monster.hp_desc }})</span></div>
          <div v-if="monster.speed"><span class="stat-label">Speed </span>{{ formatSpeed(monster.speed) }}</div>
        </div>

        <!-- Ability scores -->
        <div class="ability-scores mb-3">
          <div v-for="[key, label] in abilityLabels" :key="key" class="ability-score">
            <div class="ability-label">{{ label }}</div>
            <div class="ability-value">{{ formatAbility(monster[key]) }}</div>
            <div class="ability-mod" v-if="!isSavageWorlds && monster.system_key !== 'pf2e'">{{ modStr(monster[key]) }}</div>
          </div>
        </div>

        <!-- Saving throws / skills -->
        <div v-if="savingThrowStr(monster)" class="mb-2 text-body-2">
          <span class="stat-label">Saving Throws </span>{{ savingThrowStr(monster) }}
        </div>
        <div v-if="skillStr(monster)" class="mb-2 text-body-2">
          <span class="stat-label">Skills </span>{{ skillStr(monster) }}
        </div>

        <!-- Immunities, senses, languages -->
        <div v-if="monster.damage_immunities" class="mb-1 text-body-2"><span class="stat-label">Damage Immunities </span>{{ monster.damage_immunities }}</div>
        <div v-if="monster.damage_resistances" class="mb-1 text-body-2"><span class="stat-label">Damage Resistances </span>{{ monster.damage_resistances }}</div>
        <div v-if="monster.condition_immunities?.length" class="mb-1 text-body-2"><span class="stat-label">Condition Immunities </span>{{ conditionImmunities(monster) }}</div>
        <div v-if="monster.senses" class="mb-1 text-body-2"><span class="stat-label">Senses </span>{{ monster.senses }}</div>
        <div v-if="monster.languages" class="mb-3 text-body-2"><span class="stat-label">Languages </span>{{ monster.languages }}</div>

        <v-divider class="mb-3" />

        <!-- Description -->
        <div v-if="monster.desc" class="text-body-2 mb-3">{{ monster.desc }}</div>

        <!-- Special abilities -->
        <div v-if="monster.special_abilities?.length" class="mb-3">
          <div v-for="ab in monster.special_abilities" :key="ab.name" class="monster-ability mb-2 text-body-2">
            <span class="ability-name">{{ ab.name }}.</span> {{ ab.desc }}
          </div>
        </div>

        <template v-if="monster.actions?.length">
          <v-divider class="mb-2" />
          <div class="actions-heading mb-2">Actions</div>
          <div v-for="action in monster.actions" :key="action.name" class="monster-ability mb-2 text-body-2">
            <span class="ability-name">{{ action.name }}.</span> {{ action.desc }}
          </div>
        </template>

        <template v-if="monster.bonus_actions?.length">
          <v-divider class="mb-2 mt-2" />
          <div class="actions-heading mb-2">Bonus Actions</div>
          <div v-for="action in monster.bonus_actions" :key="action.name" class="monster-ability mb-2 text-body-2">
            <span class="ability-name">{{ action.name }}.</span> {{ action.desc }}
          </div>
        </template>

        <template v-if="monster.reactions?.length">
          <v-divider class="mb-2 mt-2" />
          <div class="actions-heading mb-2">Reactions</div>
          <div v-for="action in monster.reactions" :key="action.name" class="monster-ability mb-2 text-body-2">
            <span class="ability-name">{{ action.name }}.</span> {{ action.desc }}
          </div>
        </template>

        <template v-if="monster.legendary_actions?.length">
          <v-divider class="mb-2 mt-2" />
          <div class="actions-heading mb-2">Legendary Actions</div>
          <div v-for="action in monster.legendary_actions" :key="action.name" class="monster-ability mb-2 text-body-2">
            <span class="ability-name">{{ action.name }}.</span> {{ action.desc }}
          </div>
        </template>
      </v-card-text>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
const props = defineProps<{ modelValue: boolean; monsterId: number | null }>()
const emit = defineEmits<{ 'update:modelValue': [v: boolean] }>()
const open = computed({ get: () => props.modelValue, set: v => emit('update:modelValue', v) })

const monster = ref<Record<string, any> | null>(null)
const loading = ref(false)

const ABILITIES: [string, string][] = [
  ['str', 'STR'], ['dex', 'DEX'], ['con', 'CON'],
  ['int', 'INT'], ['wis', 'WIS'], ['cha', 'CHA'],
]
const isSavageWorlds = computed(() => monster.value?.system_key === 'savage-worlds')
const rankLabel = computed(() => isSavageWorlds.value ? 'Rango' : monster.value?.system_key === 'pf2e' ? 'Nivel' : 'CR')
const abilityLabels = computed(() => isSavageWorlds.value
  ? [['dex', 'Agility'], ['int', 'Smarts'], ['wis', 'Spirit'], ['str', 'Strength'], ['con', 'Vigor']] as [string, string][]
  : ABILITIES)

watch(() => props.monsterId, async (id) => {
  if (!id) { monster.value = null; return }
  loading.value = true
  try { monster.value = await $fetch(`/api/monsters/${id}`) }
  catch { monster.value = null }
  finally { loading.value = false }
}, { immediate: true })

function modStr(score: number | undefined): string {
  if (score == null) return ''
  const mod = Math.floor((score - 10) / 2)
  return mod >= 0 ? `+${mod}` : `${mod}`
}

function formatAbility(value: number | undefined): string {
  if (value == null) return '—'
  if (isSavageWorlds.value) return `d${value}`
  if (monster.value?.system_key === 'pf2e') return value >= 0 ? `+${value}` : `${value}`
  return String(value)
}

function formatSpeed(speed: unknown): string {
  if (typeof speed === 'string') {
    try { speed = JSON.parse(speed) } catch { return speed }
  }
  if (typeof speed === 'object' && speed !== null) {
    const unit = (speed as any).unit ?? 'ft.'
    return Object.entries(speed as Record<string, unknown>)
      .filter(([k]) => k !== 'unit')
      .map(([k, v]) => k === 'walk' ? `${v} ${unit}` : `${k} ${v} ${unit}`)
      .join(', ')
  }
  return String(speed ?? '')
}

function savingThrowStr(m: Record<string, any>): string {
  const saves = ['str_save', 'dex_save', 'con_save', 'int_save', 'wis_save', 'cha_save']
  const labels = ['Str', 'Dex', 'Con', 'Int', 'Wis', 'Cha']
  return saves.map((k, i) => m[k] != null ? `${labels[i]} ${m[k] >= 0 ? '+' : ''}${m[k]}` : '').filter(Boolean).join(', ')
}

function skillStr(m: Record<string, any>): string {
  if (!m.skills) return ''
  if (typeof m.skills === 'string') return m.skills
  if (typeof m.skills === 'object') {
    return Object.entries(m.skills as Record<string, number>)
      .map(([k, v]) => `${k} ${v >= 0 ? '+' : ''}${v}`)
      .join(', ')
  }
  return ''
}

function conditionImmunities(m: Record<string, any>): string {
  const ci = m.condition_immunities
  if (Array.isArray(ci)) return ci.map((c: any) => typeof c === 'string' ? c : c?.name ?? '').filter(Boolean).join(', ')
  return String(ci ?? '')
}

const MONSTER_TYPE_ICONS: Record<string, string> = {
  aberration: 'mdi-eye', animal: 'mdi-paw', beast: 'mdi-paw', celestial: 'mdi-star',
  construct: 'mdi-robot', dragon: 'mdi-fire', elemental: 'mdi-fire',
  fey: 'mdi-star', fiend: 'mdi-skull', giant: 'mdi-human-male',
  humanoid: 'mdi-account', monitor: 'mdi-eye', monstrosity: 'mdi-alert-circle', ooze: 'mdi-water',
  plant: 'mdi-leaf', undead: 'mdi-skull', swarm: 'mdi-circle-multiple',
}
function monsterTypeIcon(type: unknown): string {
  const t = (typeof type === 'string' ? type : (type as any)?.key ?? '').toLowerCase()
  return MONSTER_TYPE_ICONS[t] || 'mdi-help-circle'
}
</script>

<style scoped>
.ability-scores { display: grid; grid-template-columns: repeat(6, 1fr); gap: 4px; text-align: center; }
.ability-score { background: var(--dm-bg-elevated); border-radius: 6px; padding: 6px 4px; }
.ability-label { font-size: 10px; font-weight: 700; opacity: 0.7; text-transform: uppercase; }
.ability-value { font-size: 16px; font-weight: 700; }
.ability-mod { font-size: 12px; color: var(--dm-accent); }
.stat-label { font-weight: 600; }
.monster-ability { line-height: 1.5; }
.ability-name { font-weight: 700; font-style: italic; }
.actions-heading { font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: var(--dm-accent); }
</style>
