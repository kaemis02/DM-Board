(() => {
  'use strict'
  const params = new URLSearchParams(location.hash.slice(1))
  const token = params.get('token') || ''
  const spanish = params.get('lang') === 'es'
  const message = {
    waiting: spanish ? 'Esperando al GM…' : 'Waiting for the GM…',
    connected: spanish ? 'Conectado' : 'Connected',
    disconnected: spanish ? 'Conexión perdida' : 'Connection lost',
    fit: spanish ? 'Encajar tablero' : 'Fit board',
  }
  const plane = document.getElementById('plane')
  const viewport = document.getElementById('viewport')
  const safe = document.getElementById('safe')
  const status = document.getElementById('status')
  const zoomLabel = document.getElementById('zoom')
  document.getElementById('fit').textContent = message.fit
  let board = null, lastHeartbeat = 0, pan = null
  const view = { x: 0, y: 0, zoom: 1 }
  const validImage = value => typeof value === 'string' && value.length <= 28000000 && /^data:image\/(png|jpeg|gif|webp);base64,[a-z0-9+/=]+$/i.test(value)
  const finite = value => typeof value === 'number' && Number.isFinite(value)
  function validBoard(value) {
    if (!value || typeof value !== 'object' || value.version !== 1 || !finite(value.width) || !finite(value.height)
      || value.width < 40 || value.width > 100000 || value.height < 40 || value.height > 100000
      || typeof value.background !== 'string' || !/^#[0-9a-f]{6}$/i.test(value.background)
      || typeof value.grid !== 'boolean' || !Array.isArray(value.tiles) || value.tiles.length > 500
      || (value.backgroundImage !== undefined && (!validImage(value.backgroundImage) || !['cover', 'contain', 'stretch'].includes(value.backgroundFit) || !finite(value.backgroundOpacity) || value.backgroundOpacity < 0 || value.backgroundOpacity > 1))) return false
    if (value.fogCells !== undefined && (!Array.isArray(value.fogCells) || value.fogCells.some(n => typeof n !== 'number' || !Number.isInteger(n)))) return false
    if (value.fogCellSize !== undefined && (typeof value.fogCellSize !== 'number' || value.fogCellSize <= 0)) return false
    return value.tiles.every(tile => tile && (tile.kind === 'text' || tile.kind === 'image' || tile.kind === 'dice')
      && [tile.x, tile.y, tile.width, tile.height, tile.z].every(finite)
      && tile.x >= 0 && tile.y >= 0 && tile.width > 0 && tile.height > 0
      && tile.x + tile.width <= value.width && tile.y + tile.height <= value.height
      && (tile.kind === 'text' ? typeof tile.text === 'string' && tile.text.length <= 100000 : tile.kind === 'image' ? validImage(tile.image) : true))
  }
  function inlineText(parent, text) {
    // Render only plain text and simple emphasis; HTML, URLs and embeds never execute.
    const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g)
    for (const part of parts) {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        const strong = document.createElement('strong')
        strong.textContent = part.slice(2, -2)
        parent.append(strong)
      }
      else if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
        const em = document.createElement('em')
        em.textContent = part.slice(1, -1)
        parent.append(em)
      }
      else parent.append(document.createTextNode(part))
    }
  }
  function markdown(target, text) {
    for (const line of text.split('\n')) {
      const heading = /^(#{1,3})\s+(.+)$/.exec(line)
      const element = document.createElement(heading ? `h${heading[1].length}` : 'p')
      inlineText(element, heading ? heading[2] : line || ' ')
      target.append(element)
    }
  }
  function transform() {
    plane.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`
    zoomLabel.textContent = `${Math.round(view.zoom * 100)}%`
  }
  function coverZoom() {
    if (!board) return 0.15
    return Math.max(viewport.clientWidth / board.width, viewport.clientHeight / board.height)
  }
  function fit() {
    if (!board) return
    view.zoom = coverZoom()
    view.x = (viewport.clientWidth - board.width * view.zoom) / 2
    view.y = (viewport.clientHeight - board.height * view.zoom) / 2
    transform()
  }
  function applyView(value) {
    if (!board || !value || ![value.centerX, value.centerY, value.zoom].every(finite)) return
    const minZoom = coverZoom()
    view.zoom = Math.max(minZoom, Math.min(3, value.zoom))
    view.x = viewport.clientWidth / 2 - value.centerX * view.zoom
    view.y = viewport.clientHeight / 2 - value.centerY * view.zoom
    transform()
  }
  function clear(text, blackout = false) {
    document.body.classList.toggle('blackout', blackout)
    board = null
    plane.replaceChildren()
    plane.removeAttribute('style')
    safe.textContent = text
    safe.hidden = false
  }
  let lastBoardJson = null
  function render(next, remoteView) {
    if (!validBoard(next)) { clear(message.disconnected); return }
    const nextJson = JSON.stringify(next)
    const first = !board
    if (!first && nextJson === lastBoardJson && !remoteView) return
    lastBoardJson = nextJson
    document.body.classList.remove('blackout')
    board = next
    plane.replaceChildren()
    plane.style.width = `${next.width}px`
    plane.style.height = `${next.height}px`
    plane.style.backgroundColor = next.background
    const grid = next.grid
      ? 'radial-gradient(circle, rgba(210,220,235,0.34) 1.25px, transparent 1.35px)'
      : 'none'
    if (next.backgroundImage) {
      const alpha = Math.round((1 - next.backgroundOpacity) * 255).toString(16).padStart(2, '0')
      const color = next.background + alpha
      plane.style.backgroundImage = grid + ', linear-gradient(' + color + ', ' + color + '), url("' + next.backgroundImage + '")'
      plane.style.backgroundSize = '20px 20px, auto, ' + (next.backgroundFit === 'stretch' ? '100% 100%' : next.backgroundFit)
      plane.style.backgroundPosition = '0 0, center, center'
      plane.style.backgroundRepeat = 'repeat, no-repeat, no-repeat'
    }
    else {
      plane.style.backgroundImage = grid
      plane.style.backgroundSize = '20px 20px'
      plane.style.backgroundPosition = '0 0'
      plane.style.backgroundRepeat = 'repeat'
    }
    for (const tile of next.tiles) {
      const element = document.createElement('div')
      element.className = 'tile'
      Object.assign(element.style, { left: `${tile.x}px`, top: `${tile.y}px`, width: `${tile.width}px`, height: `${tile.height}px`, zIndex: String(tile.z) })
      if (tile.kind === 'text') {
        const body = document.createElement('div')
        body.className = 'text'
        markdown(body, tile.text)
        element.append(body)
      }
      else if (tile.kind === 'dice') {
        element.classList.add('tile-dice')
        const body = document.createElement('div')
        body.className = 'viewer-dice'
        body.innerHTML = '<div class="viewer-dice__placeholder">🎲</div>'
        if (tile.dice) renderDiceElement(body, tile.dice)
        element.append(body)
      }
      else {
        const img = document.createElement('img')
        img.alt = ''
        img.src = tile.image
        element.append(img)
      }
      plane.append(element)
    }
    // Render fog as a canvas layer on top of the board (new system)
    if (next.fogCells && next.fogCells.length >= 2 && next.fogCellSize > 0) {
      const fogCanvas = document.createElement('canvas')
      fogCanvas.width = next.width
      fogCanvas.height = next.height
      fogCanvas.style.cssText = `position:absolute;left:0;top:0;width:${next.width}px;height:${next.height}px;z-index:9999;pointer-events:none;`
      const ctx = fogCanvas.getContext('2d')
      if (ctx) {
        const gs = next.fogCellSize
        const cells = next.fogCells
        // Create diagonal stripe pattern for the fog texture
        const patternCanvas = document.createElement('canvas')
        patternCanvas.width = 10
        patternCanvas.height = 10
        const pc = patternCanvas.getContext('2d')
        if (pc) {
          pc.fillStyle = '#000'
          pc.fillRect(0, 0, 10, 10)
          pc.strokeStyle = 'rgba(40,40,40,0.9)'
          pc.lineWidth = 2
          pc.beginPath(); pc.moveTo(-1, 5); pc.lineTo(5, -1); pc.stroke()
          pc.beginPath(); pc.moveTo(4, 11); pc.lineTo(11, 4); pc.stroke()
        }
        const pattern = ctx.createPattern(patternCanvas, 'repeat')
        ctx.fillStyle = pattern ?? '#000'
        for (let i = 0; i + 1 < cells.length; i += 2) ctx.fillRect(cells[i] * gs, cells[i + 1] * gs, gs + 0.5, gs + 0.5)
      }
      plane.append(fogCanvas)
    }
    safe.hidden = true
    if (remoteView) applyView(remoteView)
    else if (first) fit()
    else transform()
  }
  function zoomAt(factor, x, y) {
    if (!board) return
    const next = Math.max(coverZoom(), Math.min(3, view.zoom * factor))
    view.x = x - (x - view.x) * next / view.zoom
    view.y = y - (y - view.y) * next / view.zoom
    view.zoom = next
    transform()
  }
  function renderDiceElement(target, roll) {
    target.innerHTML = ''
    target.classList.remove('viewer-dice--rolling')
    void target.offsetWidth
    target.classList.add('viewer-dice--rolling')
    const total = document.createElement('div'); total.className = 'viewer-dice__total'; total.textContent = roll.total != null ? String(roll.total) : ''
    const notation = document.createElement('div'); notation.className = 'viewer-dice__notation'; notation.textContent = roll.notation || ''
    const faces = document.createElement('div'); faces.className = 'viewer-dice__faces'; faces.textContent = Array.isArray(roll.results) ? roll.results.join(' · ') : ''
    target.append(total, notation, faces)
  }
  document.getElementById('zoomOut').addEventListener('click', () => zoomAt(0.8, viewport.clientWidth / 2, viewport.clientHeight / 2))
  document.getElementById('zoomIn').addEventListener('click', () => zoomAt(1.25, viewport.clientWidth / 2, viewport.clientHeight / 2))
  document.getElementById('fit').addEventListener('click', fit)
  viewport.addEventListener('wheel', event => { event.preventDefault(); const rect = viewport.getBoundingClientRect(); zoomAt(Math.exp(-event.deltaY * 0.001), event.clientX - rect.left, event.clientY - rect.top) }, { passive: false })
  viewport.addEventListener('pointerdown', event => { if (!board) return; pan = { id: event.pointerId, x: event.clientX, y: event.clientY, viewX: view.x, viewY: view.y }; viewport.setPointerCapture(event.pointerId) })
  viewport.addEventListener('pointermove', event => { if (!pan || pan.id !== event.pointerId) return; view.x = pan.viewX + event.clientX - pan.x; view.y = pan.viewY + event.clientY - pan.y; transform() })
  viewport.addEventListener('pointerup', event => { if (pan?.id === event.pointerId) pan = null })
  viewport.addEventListener('pointercancel', event => { if (pan?.id === event.pointerId) pan = null })
  clear(message.waiting)
  if (!/^[0-9a-f]{32}$/i.test(token) || typeof BroadcastChannel === 'undefined') return
  function showDiceRoll(roll) {
    if (!roll || typeof roll !== 'object') return
    document.querySelectorAll('.viewer-dice').forEach((target) => {
      renderDiceElement(target, roll)
    })
  }
  const channel = new BroadcastChannel(`eboard-viewer-${token}`)
  channel.onmessage = event => {
    const data = event.data
    if (!data || !['snapshot', 'black', 'heartbeat', 'view', 'dice_roll'].includes(data.type)) return
    if (data.type !== 'dice_roll') lastHeartbeat = Date.now()
    status.textContent = message.connected
    if (data.type === 'black') clear('', true)
    else if (data.type === 'snapshot') render(data.document, data.view)
    else if (data.type === 'view') applyView(data.view)
    else if (data.type === 'dice_roll') showDiceRoll(data.roll)
  }
  const tick = () => {
    if (lastHeartbeat && Date.now() - lastHeartbeat > 3500) { clear(message.disconnected); status.textContent = message.disconnected; lastHeartbeat = 0 }
    channel.postMessage({ type: 'hello', needsFrame: !board })
  }
  tick()
  // Fast polling until first frame, then slow down
  let tickFast = true
  const fastInterval = setInterval(() => {
    tick()
    if (tickFast && board) {
      tickFast = false
      clearInterval(fastInterval)
      setInterval(tick, 2000)
    }
  }, 300)
  window.addEventListener('pagehide', () => { clearInterval(interval); channel.close(); clear('', true) }, { once: true })
})()
