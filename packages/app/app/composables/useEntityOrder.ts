/**
 * Persists and applies a drag-to-reorder order for entity lists.
 * Order is stored per campaign+type in localStorage so it survives page reloads.
 */
export function useEntityOrder(campaignId: Ref<number | null>, entityType: string) {
  function storageKey(): string | null {
    return campaignId.value ? `dmb-order-${campaignId.value}-${entityType}` : null
  }

  function loadOrder(): number[] {
    if (!import.meta.client) return []
    const key = storageKey()
    if (!key) return []
    try {
      const raw = localStorage.getItem(key)
      return raw ? (JSON.parse(raw) as number[]) : []
    }
    catch { return [] }
  }

  function saveOrder(ids: number[]): void {
    if (!import.meta.client) return
    const key = storageKey()
    if (!key) return
    try { localStorage.setItem(key, JSON.stringify(ids)) }
    catch { /* storage unavailable */ }
  }

  function applyOrder<T extends { id: number }>(items: T[]): T[] {
    const order = loadOrder()
    if (!order.length) return items
    const posMap = new Map(order.map((id, i) => [id, i]))
    return [...items].sort((a, b) => {
      const ia = posMap.has(a.id) ? posMap.get(a.id)! : order.length + a.id
      const ib = posMap.has(b.id) ? posMap.get(b.id)! : order.length + b.id
      return ia - ib
    })
  }

  return { loadOrder, saveOrder, applyOrder }
}
