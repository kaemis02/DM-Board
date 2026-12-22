<template>
  <v-dialog
    :model-value="modelValue"
    max-width="800"
    @update:model-value="$emit('update:model-value', $event)"
  >
    <v-card>
      <v-card-title class="d-flex align-center ga-2">
        <v-text-field
          :model-value="searchQuery"
          autofocus
          clearable
          hide-details
          :placeholder="$t('search.placeholder')"
          prepend-inner-icon="mdi-magnify"
          variant="solo"
          flat
          @update:model-value="$emit('update:search-query', $event)"
        />
        <v-btn
          :icon="entitiesStore.showArchived ? 'mdi-archive-check' : 'mdi-archive-off'"
          :color="entitiesStore.showArchived ? 'warning' : undefined"
          variant="text"
          @click="entitiesStore.toggleShowArchived()"
        >
          <v-icon>{{ entitiesStore.showArchived ? 'mdi-archive-check' : 'mdi-archive-off' }}</v-icon>
          <v-tooltip activator="parent" location="bottom">
            {{ $t('common.showArchived') }}
          </v-tooltip>
        </v-btn>
      </v-card-title>
      <v-divider />
      <v-card-text style="max-height: 500px; overflow-y: auto">
        <!-- Search results -->
        <template v-if="searchQuery">
          <div class="text-body-small text-disabled mb-2">
            {{ $t('search.searching', { query: searchQuery }) }}
          </div>
          <v-list v-if="searchResults.length > 0">
            <v-list-item
              v-for="result in searchResults"
              :key="result.id"
              @click="$emit('select-result', result)"
            >
              <template #prepend>
                <v-icon :icon="result.icon" :color="result.color" />
              </template>
              <v-list-item-title>{{ result.name }}</v-list-item-title>
              <v-list-item-subtitle class="d-flex align-center flex-wrap ga-1">
                <span>{{ getLocalizedType(result.type) }}</span>
                <template v-if="result.linkedEntities && result.linkedEntities.length > 0">
                  <span class="mx-1">·</span>
                  <v-chip
                    v-for="linked in result.linkedEntities"
                    :key="linked"
                    size="x-small"
                    variant="tonal"
                    density="compact"
                  >
                    {{ linked }}
                  </v-chip>
                </template>
              </v-list-item-subtitle>
            </v-list-item>
          </v-list>
          <div v-else class="text-center text-disabled py-8">
            {{ $t('search.noResults') }}
          </div>
        </template>

        <!-- Empty state: recents + pinned + navigation -->
        <template v-else>
          <!-- Recent items -->
          <div v-if="recents.length > 0">
            <div class="d-flex align-center px-4 pt-2 pb-1">
              <span class="text-caption text-disabled text-uppercase flex-grow-1">{{ $t('search.recents') }}</span>
              <v-btn variant="text" size="x-small" density="compact" class="text-caption text-disabled" @click.stop="$emit('clear-recents')">
                {{ $t('search.clearAll') }}
              </v-btn>
            </div>
            <v-list density="compact">
              <v-list-item
                v-for="item in recents"
                :key="`recent-${item.type}-${item.id}`"
                @click="$emit('select-result', item)"
              >
                <template #prepend>
                  <v-icon :icon="item.icon" :color="item.color" size="small" />
                </template>
                <v-list-item-title class="text-body-2">{{ item.name }}</v-list-item-title>
                <v-list-item-subtitle class="text-caption">{{ getLocalizedType(item.type) }}</v-list-item-subtitle>
                <template #append>
                  <v-btn
                    icon="mdi-close"
                    size="x-small"
                    variant="text"
                    density="compact"
                    class="recent-remove-btn"
                    @click.stop="$emit('remove-recent', item)"
                  />
                </template>
              </v-list-item>
            </v-list>
            <v-divider class="my-1" />
          </div>

          <!-- Pinned items (favorites) -->
          <div v-if="pinned.length > 0">
            <div class="text-caption text-disabled text-uppercase px-4 pt-2 pb-1">{{ $t('search.favorites') }}</div>
            <v-list density="compact">
              <v-list-item
                v-for="item in pinned"
                :key="`pin-${item.type}-${item.id}`"
                @click="$emit('select-result', item)"
              >
                <template #prepend>
                  <v-icon :icon="item.icon" :color="item.color" size="small" />
                </template>
                <v-list-item-title class="text-body-2">{{ item.name }}</v-list-item-title>
                <v-list-item-subtitle class="text-caption">{{ getLocalizedType(item.type) }}</v-list-item-subtitle>
              </v-list-item>
            </v-list>
            <v-divider class="my-1" />
          </div>

          <!-- Navigation shortcuts -->
          <div>
            <div class="text-caption text-disabled text-uppercase px-4 pt-2 pb-1">{{ $t('search.navigate') }}</div>
            <v-list density="compact">
              <v-list-item
                v-for="nav in navItems"
                :key="nav.path"
                :prepend-icon="nav.icon"
                :to="nav.path"
                @click="$emit('update:model-value', false)"
              >
                <v-list-item-title class="text-body-2">{{ nav.label }}</v-list-item-title>
              </v-list-item>
            </v-list>
          </div>

          <div v-if="recents.length === 0 && pinned.length === 0" class="text-center text-disabled py-4">
            {{ $t('search.hint') }}
          </div>
        </template>
      </v-card-text>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
const { t } = useI18n()
const entitiesStore = useEntitiesStore()

interface SearchResult {
  id: number
  name: string
  type: string
  icon: string
  color: string
  path: string
  linkedEntities: string[]
}

interface NavItem {
  label: string
  icon: string
  path: string
}

interface Props {
  modelValue: boolean
  searchQuery: string
  searchResults: SearchResult[]
  recents?: SearchResult[]
  pinned?: SearchResult[]
}

const props = withDefaults(defineProps<Props>(), {
  recents: () => [],
  pinned: () => [],
})

defineEmits<{
  'update:model-value': [value: boolean]
  'update:search-query': [query: string]
  'select-result': [result: SearchResult]
  'remove-recent': [item: SearchResult]
  'clear-recents': []
}>()

const navItems = computed<NavItem[]>(() => [
  { label: t('nav.dashboard'), icon: 'mdi-view-dashboard', path: '/' },
  { label: t('entityTypes.NPC'), icon: 'mdi-account-group', path: '/npcs' },
  { label: t('entityTypes.Location'), icon: 'mdi-map-marker', path: '/locations' },
  { label: t('entityTypes.Item'), icon: 'mdi-treasure-chest', path: '/items' },
  { label: t('entityTypes.Faction'), icon: 'mdi-shield', path: '/factions' },
  { label: t('nav.sessions'), icon: 'mdi-book-open-page-variant', path: '/sessions' },
  { label: t('entityTypes.Lore'), icon: 'mdi-book-open-variant', path: '/lore' },
  { label: t('entityTypes.Player'), icon: 'mdi-account-star', path: '/players' },
  { label: t('nav.boards'), icon: 'mdi-view-grid', path: '/dashboard' },
])

function getLocalizedType(type: string): string {
  const typeMap: Record<string, string> = {
    NPC: t('entityTypes.NPC'),
    Location: t('entityTypes.Location'),
    Item: t('entityTypes.Item'),
    Faction: t('entityTypes.Faction'),
    Lore: t('entityTypes.Lore'),
    Session: t('entityTypes.Session'),
    Player: t('entityTypes.Player'),
    Group: t('entityTypes.Group'),
  }
  return typeMap[type] || type
}
</script>

<style scoped>
kbd {
  background-color: rgba(var(--v-theme-on-surface), 0.1);
  border-radius: 4px;
  padding: 2px 6px;
  font-family: monospace;
  font-size: 0.9em;
}
.recent-remove-btn {
  opacity: 0;
  transition: opacity 0.15s;
}
:deep(.v-list-item:hover) .recent-remove-btn {
  opacity: 0.6;
}
:deep(.v-list-item:hover) .recent-remove-btn:hover {
  opacity: 1;
}
</style>
