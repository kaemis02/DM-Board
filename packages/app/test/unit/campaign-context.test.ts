import { createPinia, setActivePinia } from 'pinia'
import { afterEach, expect, it, vi } from 'vitest'

import { useCampaignStore } from '../../app/stores/campaign'

vi.mock('../../app/stores/entities', () => ({ useEntitiesStore: vi.fn() }))
vi.mock('../../app/stores/encounter', () => ({ useEncounterStore: vi.fn() }))
vi.mock('../../app/stores/notes', () => ({ useNotesStore: vi.fn() }))

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('clears stale campaign cookies inside Nuxt context after an asynchronous failure', async () => {
  setActivePinia(createPinia())
  let inContext = false
  const cookies = new Map<string, { value: string | null }>()
  vi.stubGlobal('useNuxtApp', () => ({
    runWithContext: (callback: () => void) => {
      inContext = true
      try {
        callback()
      }
      finally {
        inContext = false
      }
    },
  }))
  vi.stubGlobal('useCookie', (key: string) => {
    if (!inContext) throw new Error('Nuxt context missing')
    if (!cookies.has(key)) cookies.set(key, { value: 'stale' })
    return cookies.get(key)
  })
  vi.stubGlobal('$fetch', vi.fn().mockRejectedValue(new Error('not found')))
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const store = useCampaignStore()
  store.activeCampaignId = '99'
  await store.loadCurrentCampaign()
  expect(store.activeCampaignId).toBeNull()
  expect(cookies.get('activeCampaignId')?.value).toBeNull()
  expect(cookies.get('activeCampaignName')?.value).toBeNull()
})
