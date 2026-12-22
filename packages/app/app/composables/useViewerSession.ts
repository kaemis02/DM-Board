import { computed, onBeforeUnmount, ref, shallowRef, watch, type Ref } from 'vue'
import type { BoardTile } from '../../types/board'
import { projectViewer, type ViewerDocument, type ViewerPolicy } from '../../types/viewer'
import { useDiceRollState } from './useDiceRollState'

type Board = { width: number, height: number, settings: { grid: { visible: boolean, size: number }, background: { color: string, fit: string, opacity: number, viewerVisible?: boolean }, fog?: { cells: number[] } }, backgroundAssetId: number | null }
type Asset = { id: number, storage_key: string }
type View = { x: number, y: number, zoom: number }
type Endpoint = { channel: BroadcastChannel, initial: boolean }

function randomToken() {
  return [...crypto.getRandomValues(new Uint8Array(16))].map(byte => byte.toString(16).padStart(2, '0')).join('')
}
function asDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Image read failed'))
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Invalid image'))
    reader.readAsDataURL(blob)
  })
}

/** Owns the GM-side channels. Only the allowlisted ViewerDocument crosses them. */
export function useViewerSession(options: {
  board: Ref<Board | null>
  tiles: Ref<BoardTile[]>
  policies: Ref<Record<string, ViewerPolicy>>
  assets: Ref<Asset[]>
  viewport: Ref<HTMLElement | null>
  view: View
  locale: Ref<string>
}) {
  const previewOpen = ref(false), previewUrl = ref(''), busy = ref(false), omitted = ref(0), connected = ref(false), panic = ref(false), suspended = ref(false), error = ref('')
  const latest = shallowRef<ViewerDocument | null>(null)
  const { lastRoll } = useDiceRollState()
  const backgroundFailed = ref(false)
  const visibleCount = computed(() => options.tiles.value.filter(tile => options.policies.value[tile.uuid]?.visible).length)
  const backgroundOmitted = computed(() => !!options.board.value?.backgroundAssetId && options.board.value.settings.background.viewerVisible === false)
  const backgroundUnmasked = computed(() => !!options.board.value?.backgroundAssetId && options.board.value.settings.background.viewerVisible !== false)
  let preview: Endpoint | null = null, viewer: Endpoint | null = null, viewerWindow: Window | null = null
  let revision = 0, lastViewerHello = 0, timer: ReturnType<typeof setTimeout> | undefined
  const cache = new Map<number, string | null>()
  const viewState = () => options.viewport.value
    ? {
        centerX: (options.viewport.value.clientWidth / 2 - options.view.x) / options.view.zoom,
        centerY: (options.viewport.value.clientHeight / 2 - options.view.y) / options.view.zoom,
        zoom: options.view.zoom,
      }
    : undefined
  async function loadImage(id: number): Promise<string | null> {
    if (cache.has(id)) return cache.get(id) ?? null
    const asset = options.assets.value.find(item => item.id === id)
    if (!asset || !/^[a-zA-Z0-9_-][a-zA-Z0-9_./-]*$/.test(asset.storage_key) || asset.storage_key.includes('..')) return null
    try {
      const response = await fetch(`/uploads/${asset.storage_key}`, { credentials: 'same-origin' })
      const contentType = response.headers.get('content-type')?.split(';')[0] ?? ''
      if (!response.ok || !/^image\/(png|jpeg|gif|webp)$/.test(contentType)) return null
      const blob = await response.blob()
      if (blob.size > 20_000_000) return null
      const data = await asDataUrl(blob)
      cache.set(id, data)
      return data
    }
    catch { return null }
  }
  function post(endpoint: Endpoint | null, forceView = false) {
    if (!endpoint) return
    if (panic.value || !latest.value) endpoint.channel.postMessage({ type: 'black' })
    else {
      const frame: { type: 'snapshot', document: ViewerDocument, view?: ReturnType<typeof viewState> } = { type: 'snapshot', document: latest.value }
      if (endpoint.initial || forceView) frame.view = viewState()
      endpoint.channel.postMessage(frame)
      endpoint.initial = false
    }
    if (!panic.value && lastRoll.value) endpoint.channel.postMessage({ type: 'dice_roll', roll: lastRoll.value })
  }
  function makeEndpoint(token: string, isViewer: boolean): Endpoint {
    const endpoint: Endpoint = { channel: new BroadcastChannel(`eboard-viewer-${token}`), initial: true }
    endpoint.channel.onmessage = (event) => {
      if (event.data?.type !== 'hello') return
      if (isViewer) {
        lastViewerHello = Date.now()
        connected.value = true
      }
      if (panic.value || !latest.value || event.data.needsFrame || endpoint.initial) post(endpoint)
      else endpoint.channel.postMessage({ type: 'heartbeat' })
    }
    return endpoint
  }
  function blackOut() {
    revision++
    latest.value = null
    for (const endpoint of [preview, viewer]) endpoint?.channel.postMessage({ type: 'black' })
  }
  async function refresh() {
    if (suspended.value) return
    const current = ++revision
    const board = options.board.value
    if (!board) return
    busy.value = true
    const source = {
      width: board.width, height: board.height, color: board.settings.background.color,
      grid: board.settings.grid.visible,
      backgroundAssetId: board.backgroundAssetId, shareBackground: board.settings.background.viewerVisible !== false,
      backgroundFit: (board.settings.background.fit === 'contain' || board.settings.background.fit === 'stretch' ? board.settings.background.fit : 'cover') as 'cover' | 'contain' | 'stretch',
      backgroundOpacity: board.settings.background.opacity,
      tiles: options.tiles.value.map(tile => ({ uuid: tile.uuid, kind: tile.kind, x: tile.x, y: tile.y, width: tile.width, height: tile.height, zIndex: tile.zIndex, data: { markdown: tile.data.markdown, assetId: tile.data.assetId, label: tile.data.label, name: tile.data.name, diceHistory: tile.data.diceHistory } })),
      policies: Object.fromEntries(Object.entries(options.policies.value).map(([key, value]) => [key, { visible: value.visible, summary: value.summary }])),
      fogCells: board.settings.fog?.cells,
      fogCellSize: board.settings.grid.size || 20,
    }
    const result = await projectViewer(source, loadImage)
    if (current !== revision) return
    latest.value = result.document
    omitted.value = result.omitted
    backgroundFailed.value = result.backgroundFailed
    busy.value = false
    post(preview)
    post(viewer)
  }
  function schedule() {
    clearTimeout(timer)
    if (suspended.value) return
    timer = setTimeout(refresh, 120)
  }
  function suspend() {
    suspended.value = true
    clearTimeout(timer)
    blackOut()
  }
  function resume() {
    suspended.value = false
    schedule()
  }
  async function openPreview() {
    error.value = ''
    if (preview) preview.channel.close()
    const token = randomToken()
    preview = makeEndpoint(token, false)
    previewUrl.value = `/viewer.html#token=${token}&lang=${options.locale.value === 'es' ? 'es' : 'en'}`
    previewOpen.value = true
    await refresh()
  }
  function closePreview() {
    preview?.channel.postMessage({ type: 'black' })
    preview?.channel.close()
    preview = null
    previewOpen.value = false
    previewUrl.value = ''
  }
  function openViewer() {
    if (viewerWindow && !viewerWindow.closed) {
      viewerWindow.focus()
      return
    }
    const token = randomToken()
    const next = window.open(`/viewer.html#token=${token}&lang=${options.locale.value === 'es' ? 'es' : 'en'}`, 'eboard-viewer', 'popup,width=1100,height=750')
    if (!next) {
      error.value = 'popup'
      return
    }
    viewer?.channel.close()
    viewer = makeEndpoint(token, true)
    viewerWindow = next
    lastViewerHello = 0
    connected.value = false
    // Trigger refresh so latest.value is populated before the viewer's first hello
    schedule()
  }
  function sendView() {
    if (viewer && !panic.value && latest.value) viewer.channel.postMessage({ type: 'view', view: viewState() })
  }
  function broadcastDiceRoll(roll: { notation: string, results: number[], total: number, ts: number }) {
    for (const endpoint of [preview, viewer]) endpoint?.channel.postMessage({ type: 'dice_roll', roll })
  }
  function togglePanic() {
    panic.value = !panic.value
    post(preview)
    post(viewer)
  }
  const panicKey = (event: KeyboardEvent) => {
    if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.code === 'Period') {
      event.preventDefault()
      togglePanic()
    }
  }
  if (import.meta.client) window.addEventListener('keydown', panicKey)
  const heartbeat = import.meta.client
    ? setInterval(() => {
        if (viewer && Date.now() - lastViewerHello > 3500) connected.value = false
      }, 1000)
    : undefined
  watch([options.tiles, options.board], schedule, { deep: true })
  watch(lastRoll, (roll) => {
    if (!roll || panic.value) return
    for (const endpoint of [preview, viewer]) endpoint?.channel.postMessage({ type: 'dice_roll', roll })
  }, { deep: true })
  watch(() => options.board.value?.settings.background.viewerVisible, (next, previous) => {
    if (previous !== false && next === false) blackOut()
  }, { flush: 'sync' })
  watch(options.policies, () => {
    blackOut()
    schedule()
  }, { deep: true, flush: 'sync' })
  watch(() => options.tiles.value.map(tile => tile.uuid).join(','), (next, previous) => {
    const remaining = new Set(next.split(','))
    if (previous?.split(',').some(uuid => !remaining.has(uuid) && options.policies.value[uuid]?.visible)) blackOut()
  }, { flush: 'sync' })
  onBeforeUnmount(() => {
    revision++
    if (import.meta.client) window.removeEventListener('keydown', panicKey)
    clearTimeout(timer)
    if (heartbeat) clearInterval(heartbeat)
    for (const endpoint of [preview, viewer]) {
      endpoint?.channel.postMessage({ type: 'black' })
      endpoint?.channel.close()
    }
  })
  return { previewOpen, previewUrl, visibleCount, backgroundOmitted, backgroundUnmasked, backgroundFailed, busy, omitted, connected, panic, suspended, error, openPreview, closePreview, openViewer, sendView, togglePanic, blackOut, suspend, resume, refresh, broadcastDiceRoll }
}
