<template>
  <v-card class="monster-card dm-glass-card" @click="$emit('view', monster)">
    <v-card-text class="pa-3">
      <div class="d-flex align-center ga-2">
        <!-- Type icon avatar -->
        <v-avatar size="40" :color="avatarColor" rounded="lg" class="flex-shrink-0">
          <v-icon :icon="typeIcon" size="22" color="white" />
        </v-avatar>

        <!-- Name + meta -->
        <div class="flex-grow-1 overflow-hidden">
          <div class="monster-name text-truncate">{{ monster.name }}</div>
          <div class="monster-meta mt-1">
            <v-chip size="x-small" :color="avatarColor" variant="tonal" class="type-chip">{{ typeLabel }}</v-chip>
            <v-chip v-if="!['srd', 'pf2e-local', 'savage-worlds-local'].includes(monster.source)" size="x-small" color="primary" variant="tonal">{{ $t('monsters.custom') }}</v-chip>
          </div>
        </div>

        <!-- HP / AC -->
        <div class="text-right flex-shrink-0">
          <div class="text-caption text-medium-emphasis">{{ primaryLabel }} {{ monster.hp }}</div>
          <div class="text-caption text-medium-emphasis">{{ secondaryLabel }} {{ monster.ac }}</div>
        </div>
      </div>
    </v-card-text>

    <!-- Delete action on hover (custom only) -->
    <div v-if="!['srd', 'pf2e-local', 'savage-worlds-local'].includes(monster.source)" class="monster-actions">
      <v-btn
        icon="mdi-delete-outline"
        size="x-small"
        variant="text"
        color="error"
        @click.stop="confirmDelete"
      />
    </div>
  </v-card>
</template>

<script setup lang="ts">
interface Monster {
  id: number
  name: string
  cr: string
  type: string
  size: string
  ac: number
  hp: number
  icon_type: string
  source: string
  system_key?: string
  campaign_id: number | null
}

const props = defineProps<{ monster: Monster }>()
const emit = defineEmits<{ (e: 'delete', monster: Monster): void; (e: 'view', monster: Monster): void }>()
const { locale } = useI18n()

const TYPE_ICONS: Record<string, string> = {
  aberration: 'mdi-eye',
  animal: 'mdi-paw',
  beast: 'mdi-paw',
  celestial: 'mdi-star',
  construct: 'mdi-robot',
  // Use only icons bundled by the MDI font; unsupported aliases render as empty squares.
  dragon: 'mdi-fire',
  elemental: 'mdi-fire',
  fey: 'mdi-star',
  fiend: 'mdi-skull',
  giant: 'mdi-human-male',
  humanoid: 'mdi-account',
  monitor: 'mdi-eye',
  monstrosity: 'mdi-alert-circle',
  ooze: 'mdi-water',
  plant: 'mdi-leaf',
  swarm: 'mdi-circle-multiple',
  undead: 'mdi-skull',
  unknown: 'mdi-help-circle',
}

const TYPE_COLORS: Record<string, string> = {
  aberration: 'purple-darken-2',
  animal: 'green-darken-2',
  beast: 'green-darken-2',
  celestial: 'amber-darken-1',
  construct: 'blue-grey',
  dragon: 'red-darken-3',
  elemental: 'deep-orange',
  fey: 'teal',
  fiend: 'red-darken-4',
  giant: 'brown-darken-1',
  humanoid: 'blue-darken-2',
  monitor: 'indigo-darken-2',
  monstrosity: 'green-darken-4',
  ooze: 'lime-darken-2',
  plant: 'green',
  swarm: 'orange-darken-2',
  undead: 'grey-darken-3',
  unknown: 'blue-grey-darken-2',
}

const typeIcon = computed(() => {
  const t = (props.monster.icon_type || props.monster.type || '').toLowerCase()
  for (const [key, icon] of Object.entries(TYPE_ICONS)) {
    if (t.includes(key)) return icon
  }
  return TYPE_ICONS.unknown
})

const avatarColor = computed(() => {
  const t = (props.monster.icon_type || props.monster.type || '').toLowerCase()
  for (const [key, color] of Object.entries(TYPE_COLORS)) {
    if (t.includes(key)) return color
  }
  return 'grey-darken-2'
})

const typeLabel = computed(() => {
  const key = (props.monster.type || '').toLowerCase()
  if (!locale.value.toLowerCase().startsWith('es')) return key === 'unknown' || !key ? 'Creature' : props.monster.type
  const labels: Record<string, string> = {
    aberration: 'Aberración', beast: 'Bestia', animal: 'Animal', celestial: 'Celestial', construct: 'Constructo',
    dragon: 'Dragón', elemental: 'Elemental', fey: 'Feérico', fiend: 'Infernal', giant: 'Gigante',
    humanoid: 'Humanoide', monitor: 'Monitor', monstrosity: 'Monstruosidad', ooze: 'Limo', plant: 'Planta', swarm: 'Enjambre', undead: 'No muerto', unknown: 'Criatura',
  }
  return labels[key] ?? (props.monster.type || 'Criatura')
})

const isSavageWorlds = computed(() => props.monster.system_key === 'savage-worlds')
const primaryLabel = computed(() => isSavageWorlds.value ? (locale.value.toLowerCase().startsWith('es') ? 'Dureza' : 'Toughness') : 'HP')
const secondaryLabel = computed(() => isSavageWorlds.value ? (locale.value.toLowerCase().startsWith('es') ? 'Parada' : 'Parry') : 'AC')

function confirmDelete() {
  emit('delete', props.monster)
}
</script>

<style scoped>
.monster-card {
  position: relative;
  cursor: pointer;
  transition: box-shadow 0.15s;
}
.monster-card:hover {
  box-shadow: 0 2px 12px rgba(0,0,0,0.3);
}
.monster-name {
  font-family: var(--dm-font-brand, 'Cinzel', Georgia, serif);
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--dm-text-primary);
  line-height: 1.2;
}
.monster-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  min-width: 0;
}
.type-chip {
  font-weight: 700;
  letter-spacing: 0.02em;
}
.monster-actions {
  position: absolute;
  top: 4px;
  right: 4px;
  opacity: 0;
  transition: opacity 0.15s;
}
.monster-card:hover .monster-actions {
  opacity: 1;
}
</style>
