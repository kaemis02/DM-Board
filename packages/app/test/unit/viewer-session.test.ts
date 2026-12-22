// @vitest-environment happy-dom
import { createApp, defineComponent, nextTick, ref } from 'vue'
import { afterEach, expect, it, vi } from 'vitest'
import { useViewerSession } from '../../app/composables/useViewerSession'
import type { BoardTile } from '../../types/board'
import type { ViewerPolicy } from '../../types/viewer'

class FakeChannel {
  static channels: FakeChannel[] = []
  onmessage: ((event: { data: unknown }) => void) | null = null
  sent: unknown[] = []
  constructor(public name: string) { FakeChannel.channels.push(this) }
  postMessage(data: unknown) { this.sent.push(structuredClone(data)) }
  close() {}
}
afterEach(() => {
  vi.unstubAllGlobals()
  document.body.replaceChildren()
  FakeChannel.channels = []
})
it('only emits public projection and suspends transmission during visibility changes', async () => {
  vi.stubGlobal('BroadcastChannel', FakeChannel)
  const tile: BoardTile = { uuid: '12345678-1234-4123-8123-123456789012', kind: 'markdown', x: 0, y: 0, width: 200, height: 100, zIndex: 0, locked: false, data: { version: 1, markdown: 'GM SECRET' } }
  const board = ref({ width: 1920, height: 1080, settings: { grid: { visible: true }, background: { color: '#202124', fit: 'cover', opacity: 1 } }, backgroundAssetId: null })
  const tiles = ref([tile]), policies = ref<Record<string, ViewerPolicy>>({})
  const assets = ref<Array<{ id: number, storage_key: string }>>([]), viewport = ref<HTMLElement | null>(null), locale = ref('en')
  let session!: ReturnType<typeof useViewerSession>
  const app = createApp(defineComponent({
    setup() {
      session = useViewerSession({ board, tiles, policies, assets, viewport, view: { x: 0, y: 0, zoom: 1 }, locale })
      return () => null
    },
  }))
  app.mount(document.createElement('div'))
  await session.openPreview()
  const channel = FakeChannel.channels[0]!
  expect(JSON.stringify(channel.sent)).not.toContain('GM SECRET')
  policies.value[tile.uuid] = { visible: true, summary: 'Public information' }
  await session.refresh()
  expect(JSON.stringify(channel.sent)).toContain('Public information')
  expect(JSON.stringify(channel.sent)).not.toContain('GM SECRET')
  session.suspend()
  expect(channel.sent.at(-1)).toEqual({ type: 'black' })
  policies.value[tile.uuid] = { visible: false, summary: null }
  await session.refresh()
  expect(channel.sent.at(-1)).toEqual({ type: 'black' })
  session.resume()
  await session.refresh()
  expect(JSON.stringify(channel.sent.at(-1))).not.toContain('Public information')
  expect(JSON.stringify(channel.sent.at(-1))).not.toContain('GM SECRET')
  app.unmount()
  await nextTick()
})
