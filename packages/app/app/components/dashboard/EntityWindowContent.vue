<template>
  <div class="entity-window">
    <div v-if="loading" class="entity-window__loading">
      <v-progress-circular indeterminate size="32" />
    </div>
    <div v-else-if="entity" class="entity-window__content">
      <div v-if="imageUrl" class="entity-window__image">
        <img :src="imageUrl" :alt="(entity.name as string)" />
      </div>
      <div class="entity-window__header">
        <v-icon :icon="kindIcon" size="16" class="mr-1" />
        <span class="entity-window__name">{{ entity.name }}</span>
      </div>
      <div v-if="entity.description" class="entity-window__desc">{{ entity.description }}</div>
      <div v-if="meta?.notes" class="entity-window__notes">
        <v-divider class="my-2" />
        <div class="entity-window__notes-text">{{ meta?.notes }}</div>
      </div>
      <!-- NPC-specific fields -->
      <template v-if="kind === 'npc'">
        <v-divider v-if="meta?.race || meta?.class || meta?.hp_max != null" class="my-2" />
        <div v-if="meta?.race" class="entity-window__field"><strong>{{ $t('npcs.race') }}:</strong> {{ meta.race }}</div>
        <div v-if="meta?.class" class="entity-window__field"><strong>{{ $t('npcs.class') }}:</strong> {{ Array.isArray(meta.class) ? (meta.class as string[]).join(', ') : meta.class }}</div>
        <div v-if="meta?.hp_max != null" class="entity-window__field entity-window__hp-row">
          <strong>HP:</strong>
          <div class="entity-window__hp-ctrl">
            <v-btn icon="mdi-minus" size="x-small" variant="text" density="compact" @click.stop="adjustWindowHp(-1)" />
            <span class="entity-window__hp-val">{{ windowHp }} / {{ meta.hp_max }}</span>
            <v-btn icon="mdi-plus" size="x-small" variant="text" density="compact" @click.stop="adjustWindowHp(1)" />
          </div>
        </div>
        <div v-if="meta?.initiative != null" class="entity-window__field"><strong>{{ $t('npcs.initiative') }}:</strong> {{ meta.initiative }}</div>
        <div v-if="meta?.condition" class="entity-window__field"><strong>{{ $t('npcs.condition') }}:</strong> {{ meta.condition }}</div>
      </template>
      <!-- Player fields -->
      <template v-if="kind === 'player'">
        <v-divider v-if="meta?.hp_max != null" class="my-2" />
        <div v-if="meta?.hp_max != null" class="entity-window__field entity-window__hp-row">
          <strong>HP:</strong>
          <div class="entity-window__hp-ctrl">
            <v-btn icon="mdi-minus" size="x-small" variant="text" density="compact" @click.stop="adjustWindowHp(-1)" />
            <span class="entity-window__hp-val">{{ windowHp }} / {{ meta.hp_max }}</span>
            <v-btn icon="mdi-plus" size="x-small" variant="text" density="compact" @click.stop="adjustWindowHp(1)" />
          </div>
        </div>
        <div v-if="meta?.player_name" class="entity-window__field"><strong>{{ $t('players.playerName') }}:</strong> {{ meta.player_name }}</div>
      </template>
      <!-- Location fields -->
      <template v-if="kind === 'location'">
        <div v-if="meta?.type" class="entity-window__field"><strong>{{ $t('locations.type') }}:</strong> {{ meta.type }}</div>
      </template>
      <!-- Item fields -->
      <template v-if="kind === 'item'">
        <div v-if="meta?.rarity" class="entity-window__field"><strong>{{ $t('items.rarity') }}:</strong> {{ meta.rarity }}</div>
        <div v-if="meta?.value != null" class="entity-window__field"><strong>{{ $t('items.value') }}:</strong> {{ meta.value }}</div>
      </template>
      <div class="entity-window__actions">
        <v-btn
          size="small"
          variant="text"
          density="compact"
          prepend-icon="mdi-open-in-new"
          @click.stop="navigateTo(entityPath, { open: { target: '_blank' } })"
        >{{ $t('common.openFull') }}</v-btn>
      </div>
    </div>
    <div v-else class="entity-window__error">{{ $t('common.notFound') }}</div>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{ kind: string, entityId: number }>()
const campaignStore = useCampaignStore()

const entity = ref<Record<string, unknown> | null>(null)
const loading = ref(true)
const windowHp = ref(0)

watch(entity, (e) => {
  const m = e?.metadata as Record<string, unknown> | null | undefined
  if (m?.hp_current != null) windowHp.value = m.hp_current as number
  else if (m?.hp_max != null) windowHp.value = m.hp_max as number
}, { immediate: true })

async function adjustWindowHp(delta: number) {
  if (!entity.value) return
  const m = entity.value.metadata as Record<string, unknown> | null | undefined
  const max = (m?.hp_max as number) ?? 999
  windowHp.value = Math.max(0, Math.min(max, windowHp.value + delta))
  const hpRoute = props.kind === 'player' ? 'players' : 'npcs'
  try {
    await $fetch(`/api/${hpRoute}/${props.entityId}`, {
      method: 'PATCH',
      body: { metadata: { ...m, hp_current: windowHp.value } },
    })
  }
  catch { /* silent */ }
}

const kindRouteMap: Record<string, string> = {
  npc: 'npcs', location: 'locations', item: 'items', lore: 'lore', encounter: 'encounters', player: 'players',
  faction: 'factions', monster: 'monsters',
}
const kindIconMap: Record<string, string> = {
  npc: 'mdi-account', location: 'mdi-map-marker', item: 'mdi-sword', lore: 'mdi-book-open-variant', encounter: 'mdi-sword-cross', player: 'mdi-account-star',
  faction: 'mdi-shield-outline', monster: 'mdi-skull',
}

const kindIcon = computed(() => kindIconMap[props.kind] ?? 'mdi-shape')
const entityPath = computed(() => {
  const base = kindRouteMap[props.kind] ?? props.kind + 's'
  return `/${base}?highlight=${props.entityId}`
})
const imageUrl = computed(() => {
  const key = entity.value?.image_url as string | undefined
  return key ? `/uploads/${key}` : null
})
const meta = computed(() => entity.value?.metadata as Record<string, unknown> | null | undefined)

onMounted(async () => {
  if (!props.entityId) {
    loading.value = false
    return
  }
  try {
    const route = kindRouteMap[props.kind] ?? props.kind + 's'
    entity.value = await $fetch<Record<string, unknown>>(`/api/${route}/${props.entityId}`)
  }
  catch { entity.value = null }
  finally { loading.value = false }
})
</script>

<style scoped>
.entity-window { height: 100%; overflow-y: auto; padding: 4px; }
.entity-window__loading { display: flex; justify-content: center; padding: 24px; }
.entity-window__image { margin-bottom: 10px; border-radius: 6px; overflow: hidden; max-height: 160px; }
.entity-window__image img { width: 100%; height: 160px; object-fit: cover; }
.entity-window__header { display: flex; align-items: center; gap: 4px; margin-bottom: 6px; }
.entity-window__name { font-weight: 600; font-size: 1rem; }
.entity-window__desc { font-size: 0.84rem; color: rgba(var(--v-theme-on-surface), 0.75); line-height: 1.5; white-space: pre-wrap; }
.entity-window__notes-text { font-size: 0.82rem; color: rgba(var(--v-theme-on-surface), 0.65); white-space: pre-wrap; }
.entity-window__field { font-size: 0.82rem; margin-bottom: 2px; }
.entity-window__hp-row { display: flex; align-items: center; gap: 8px; }
.entity-window__hp-ctrl { display: flex; align-items: center; gap: 2px; }
.entity-window__hp-val { font-size: 0.82rem; min-width: 52px; text-align: center; }
.entity-window__error { padding: 16px; text-align: center; color: rgba(var(--v-theme-on-surface), 0.5); }
.entity-window__actions { margin-top: 10px; padding-top: 6px; border-top: 1px solid rgba(var(--v-border-color), 0.2); }
</style>
