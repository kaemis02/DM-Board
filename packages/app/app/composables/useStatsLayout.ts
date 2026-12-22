export interface StatsWidgetLayout {
  id: string
  visible: boolean
  cols: number
}

const DEFAULT_STATS_LAYOUT: StatsWidgetLayout[] = [
  { id: 'next-session', visible: true, cols: 6 },
  { id: 'calendar', visible: true, cols: 3 },
  { id: 'notes', visible: true, cols: 3 },
  { id: 'pinned', visible: true, cols: 3 },
]

export function useStatsLayout(campaignId: Ref<number | null | undefined>) {
  const layout = ref<StatsWidgetLayout[]>(DEFAULT_STATS_LAYOUT.map(widget => ({ ...widget })))
  const loading = ref(false)

  async function load() {
    if (!campaignId.value) return
    loading.value = true
    try {
      const saved = await $fetch<StatsWidgetLayout[] | null>(`/api/campaigns/${campaignId.value}/stats-layout`)
      if (saved?.length) {
        const validIds = new Set(DEFAULT_STATS_LAYOUT.map(item => item.id))
        const filtered = saved.filter(item => validIds.has(item.id))
        const known = new Set(filtered.map(item => item.id))
        layout.value = [...filtered, ...DEFAULT_STATS_LAYOUT.filter(item => !known.has(item.id)).map(item => ({ ...item }))]
      }
    }
    finally {
      loading.value = false
    }
  }

  async function save(next: StatsWidgetLayout[]) {
    if (!campaignId.value) return
    // Splice in-place so VueDraggable's array reference stays valid across saves
    layout.value.splice(0, layout.value.length, ...next)
    await $fetch(`/api/campaigns/${campaignId.value}/stats-layout`, { method: 'PUT', body: next })
  }

  async function reset() {
    await save(DEFAULT_STATS_LAYOUT.map(widget => ({ ...widget })))
  }

  return { layout, loading, load, save, reset, defaults: DEFAULT_STATS_LAYOUT }
}
