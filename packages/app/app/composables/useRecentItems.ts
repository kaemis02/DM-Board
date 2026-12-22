const MAX_RECENTS = 8
const BASE_KEY = 'dm-board:recent-items'

export interface RecentItem {
  id: number
  name: string
  type: string
  icon: string
  color: string
  path: string
  visitedAt: number
}

// Per-campaign recent items cache: campaignKey → ref
const cache = new Map<string, ReturnType<typeof ref<RecentItem[]>>>()

function storageKey(campaignId?: number | null): string {
  return campaignId ? `${BASE_KEY}:${campaignId}` : BASE_KEY
}

function getStore(campaignId?: number | null) {
  const key = storageKey(campaignId)
  if (!cache.has(key)) cache.set(key, ref<RecentItem[]>([]))
  return cache.get(key)!
}

function loadFromStorage(campaignId?: number | null) {
  if (!import.meta.client) return
  const key = storageKey(campaignId)
  const store = getStore(campaignId)
  try {
    const raw = localStorage.getItem(key)
    store.value = raw ? JSON.parse(raw) : []
  }
  catch {
    store.value = []
  }
}

function saveToStorage(campaignId?: number | null) {
  if (!import.meta.client) return
  const key = storageKey(campaignId)
  const store = getStore(campaignId)
  try {
    localStorage.setItem(key, JSON.stringify(store.value))
  }
  catch { /* ignore write errors */ }
}

export function useRecentItems(campaignId?: number | null) {
  const store = getStore(campaignId)

  if (import.meta.client && store.value.length === 0) {
    loadFromStorage(campaignId)
  }

  function addRecent(item: Omit<RecentItem, 'visitedAt'>) {
    const existing = store.value.findIndex(r => r.id === item.id && r.type === item.type)
    if (existing !== -1) store.value.splice(existing, 1)
    store.value.unshift({ ...item, visitedAt: Date.now() })
    if (store.value.length > MAX_RECENTS) {
      store.value = store.value.slice(0, MAX_RECENTS)
    }
    saveToStorage(campaignId)
  }

  function removeRecent(id: number, type: string) {
    const idx = store.value.findIndex(r => r.id === id && r.type === type)
    if (idx !== -1) {
      store.value.splice(idx, 1)
      saveToStorage(campaignId)
    }
  }

  function clearRecents() {
    store.value = []
    saveToStorage(campaignId)
  }

  return { recentItems: computed(() => store.value), addRecent, removeRecent, clearRecents }
}
