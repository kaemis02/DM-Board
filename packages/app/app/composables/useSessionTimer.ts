/** Global session timer — shared state for the active session clock.
 *  Timer state is kept in a Pinia-like pattern via useState so it persists
 *  across navigation without being reset.
 */

export interface SessionTimerState {
  active: boolean
  startedAt: number | null // Date.now() when session started (adjusted for paused time)
  sessionId: number | null
  pausedAt: number | null // Date.now() when paused, null if running
  accumulatedMs: number // ms elapsed before the current run segment
}

const STORAGE_KEY = 'dm-session-timer'

function loadFromStorage(): SessionTimerState | null {
  if (import.meta.server) return null
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as SessionTimerState
    if (!parsed?.active || !parsed.startedAt) return null
    return parsed
  }
  catch { return null }
}

function saveToStorage(state: SessionTimerState) {
  if (import.meta.server) return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  }
  catch { /* storage unavailable */ }
}

function clearStorage() {
  if (import.meta.server) return
  try {
    localStorage.removeItem(STORAGE_KEY)
  }
  catch { /* ignore */ }
}

export function useSessionTimer() {
  const state = useState<SessionTimerState>('session-timer', () => {
    const saved = loadFromStorage()
    return saved ?? { active: false, startedAt: null, sessionId: null, pausedAt: null, accumulatedMs: 0 }
  })

  const now = ref(Date.now())
  let _interval: ReturnType<typeof setInterval> | null = null

  function _tick() {
    now.value = Date.now()
  }

  function _startTick() {
    if (_interval) return
    _interval = setInterval(_tick, 1000)
  }

  function _stopTick() {
    if (_interval) {
      clearInterval(_interval)
      _interval = null
    }
  }

  // Start tick if active and not paused on mount
  if (import.meta.client && state.value.active && !state.value.pausedAt) {
    _startTick()
  }

  onUnmounted(() => {
    _stopTick()
  })

  const isPaused = computed(() => state.value.active && !!state.value.pausedAt)

  const elapsedMs = computed(() => {
    if (!state.value.active) return 0
    if (state.value.pausedAt) {
      return state.value.accumulatedMs
    }
    if (!state.value.startedAt) return 0
    return state.value.accumulatedMs + (now.value - state.value.startedAt)
  })

  const formatted = computed(() => {
    const ms = Math.max(0, elapsedMs.value)
    const totalSecs = Math.floor(ms / 1000)
    const h = Math.floor(totalSecs / 3600)
    const m = Math.floor((totalSecs % 3600) / 60)
    const s = totalSecs % 60
    if (h > 0) {
      return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    }
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  })

  function start(sessionId?: number) {
    // accumulatedMs: 1000 so initial display shows 00:00:01 immediately
    state.value = { active: true, startedAt: Date.now(), sessionId: sessionId ?? null, pausedAt: null, accumulatedMs: 1000 }
    saveToStorage(state.value)
    _startTick()
  }

  function pause() {
    if (!state.value.active || state.value.pausedAt) return
    _stopTick()
    const accumulated = state.value.accumulatedMs + (Date.now() - (state.value.startedAt ?? Date.now()))
    state.value = { ...state.value, pausedAt: Date.now(), accumulatedMs: accumulated, startedAt: null }
    saveToStorage(state.value)
  }

  function resume() {
    if (!state.value.active || !state.value.pausedAt) return
    state.value = { ...state.value, pausedAt: null, startedAt: Date.now() }
    saveToStorage(state.value)
    _startTick()
  }

  function stop() {
    _stopTick()
    const durationMinutes = Math.round(elapsedMs.value / 60000)
    const sessionId = state.value.sessionId
    state.value = { active: false, startedAt: null, sessionId: null, pausedAt: null, accumulatedMs: 0 }
    clearStorage()
    return { durationMinutes, sessionId }
  }

  return {
    isActive: computed(() => state.value.active),
    isPaused,
    formatted,
    elapsedMs,
    sessionId: computed(() => state.value.sessionId),
    start,
    pause,
    resume,
    stop,
  }
}
