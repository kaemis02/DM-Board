export interface InternalWindowState {
  id: string
  resourceKey: string
  title: string
  x: number
  y: number
  width: number
  height: number
  minimized: boolean
  zIndex: number
  meta?: Record<string, unknown>
}

const MAX_WINDOWS = 12
const MIN_WIDTH = 280
const MIN_HEIGHT = 180

export function useWindowManager() {
  const windows = useState<InternalWindowState[]>('internal-windows', () => [])
  const nextZ = useState('internal-window-next-z', () => 2000)

  function focus(id: string) {
    const target = windows.value.find(window => window.id === id)
    if (!target) return
    target.minimized = false
    target.zIndex = ++nextZ.value
  }

  function open(input: Omit<InternalWindowState, 'zIndex' | 'minimized'>) {
    const existing = windows.value.find(window => window.resourceKey === input.resourceKey)
    if (existing) {
      focus(existing.id)
      return existing
    }
    if (windows.value.length >= MAX_WINDOWS) return null
    const window: InternalWindowState = {
      ...input,
      width: Math.max(MIN_WIDTH, input.width),
      height: Math.max(MIN_HEIGHT, input.height),
      minimized: false,
      zIndex: ++nextZ.value,
    }
    windows.value.push(window)
    return window
  }

  function update(id: string, patch: Partial<Pick<InternalWindowState, 'x' | 'y' | 'width' | 'height'>>) {
    const target = windows.value.find(window => window.id === id)
    if (!target) return
    if (patch.x !== undefined) target.x = Math.max(-target.width + 80, patch.x)
    if (patch.y !== undefined) target.y = Math.max(0, patch.y)
    if (patch.width !== undefined) target.width = Math.max(MIN_WIDTH, patch.width)
    if (patch.height !== undefined) target.height = Math.max(MIN_HEIGHT, patch.height)
  }

  function minimize(id: string) {
    const target = windows.value.find(window => window.id === id)
    if (target) target.minimized = true
  }

  function close(id: string) {
    windows.value = windows.value.filter(window => window.id !== id)
  }

  function recover() {
    const viewportWidth = import.meta.client ? window.innerWidth : 1366
    windows.value.forEach((window, index) => {
      window.x = Math.max(16, Math.min(window.x, viewportWidth - 80))
      window.y = Math.max(16, window.y)
      window.zIndex = 2000 + index
    })
  }

  return { windows: readonly(windows), open, focus, update, minimize, close, recover, maxWindows: MAX_WINDOWS }
}
