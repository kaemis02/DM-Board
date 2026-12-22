// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest'

class FakeChannel {
  static instance: FakeChannel
  onmessage: ((event: { data: unknown }) => void) | null = null
  sent: unknown[] = []
  constructor(public name: string) { FakeChannel.instance = this }
  postMessage(data: unknown) { this.sent.push(data) }
  close() {}
  receive(data: unknown) { this.onmessage?.({ data }) }
}
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  document.body.replaceChildren()
})
it('renders public text without executing markup and removes it when the channel disappears', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(10000)
  vi.stubGlobal('BroadcastChannel', FakeChannel)
  window.history.replaceState({}, '', '/viewer.html#token=0123456789abcdef0123456789abcdef')
  document.body.innerHTML = '<span id="status"></span><button id="fit"></button><button id="zoomOut"></button><button id="zoomIn"></button><span id="zoom"></span><main id="viewport"><div id="plane"></div><div id="safe"></div></main>'
  // @ts-expect-error Viewer is a standalone browser script, not an imported module.
  await import('../../public/viewer.js')
  const channel = FakeChannel.instance
  channel.receive({ type: 'snapshot', document: { version: 1, width: 1920, height: 1080, background: '#202124', grid: false, tiles: [{ kind: 'text', x: 0, y: 0, width: 200, height: 100, z: 1, text: '<img src=x onerror=alert(1)> visible' }] } })
  expect(document.getElementById('plane')?.textContent).toContain('<img src=x onerror=alert(1)>')
  expect(document.querySelector('#plane img')).toBeNull()
  expect(document.getElementById('safe')?.hidden).toBe(true)
  channel.receive({ type: 'snapshot', document: { version: 1, width: 19200, height: 10800, background: '#202124', grid: false, tiles: [{ kind: 'text', x: 0, y: 0, width: 200, height: 100, z: 1, text: 'large board' }] } })
  expect(document.getElementById('plane')?.textContent).toContain('large board')
  channel.receive({ type: 'black' })
  expect(document.getElementById('plane')?.textContent).toBe('')
  expect(document.body.classList.contains('blackout')).toBe(true)
  channel.receive({ type: 'snapshot', document: { version: 1, width: 1920, height: 1080, background: '#202124', grid: false, tiles: [{ kind: 'text', x: 0, y: 0, width: 200, height: 100, z: 1, text: 'public' }] } })
  expect(document.body.classList.contains('blackout')).toBe(false)
  vi.advanceTimersByTime(4000)
  expect(document.getElementById('plane')?.textContent).toBe('')
  expect(document.getElementById('safe')?.hidden).toBe(false)
})
