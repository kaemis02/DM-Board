import { describe, expect, it, vi } from 'vitest'
import { projectViewer, type ViewerSource } from '../../types/viewer'

const source: ViewerSource = {
  width: 1920, height: 1080, color: '#202124', grid: true,
  tiles: [
    { uuid: 'private-id', kind: 'markdown', x: 0, y: 0, width: 200, height: 100, zIndex: 1, data: { markdown: 'GM SECRET' } },
    { uuid: 'summary-id', kind: 'markdown', x: 220, y: 0, width: 200, height: 100, zIndex: 2, data: { markdown: 'HIDDEN DETAIL' } },
    { uuid: 'image-id', kind: 'image', x: 440, y: 0, width: 200, height: 100, zIndex: 3, data: { assetId: 42 } },
    { uuid: 'future-map-id', kind: 'map', x: 660, y: 0, width: 200, height: 100, zIndex: 4, data: {} },
  ],
  policies: { 'summary-id': { visible: true, summary: 'Public summary' }, 'image-id': { visible: true, summary: null }, 'future-map-id': { visible: true, summary: null } },
}
describe('viewer projection', () => {
  it('contains only explicit public content, never source identifiers or private text', async () => {
    const image = 'data:image/png;base64,YWJj'
    const load = vi.fn().mockResolvedValue(image)
    const result = await projectViewer(source, load)
    const payload = JSON.stringify(result.document)
    expect(payload).not.toContain('GM SECRET')
    expect(payload).not.toContain('HIDDEN DETAIL')
    expect(payload).not.toContain('private-id')
    expect(payload).not.toContain('summary-id')
    expect(payload).not.toContain('assetId')
    expect(payload).toContain('Public summary')
    expect(result.document.tiles).toHaveLength(2)
    expect(result.omitted).toBe(1)
    expect(load).toHaveBeenCalledOnce()
  })
  it('fails closed for unshareable image assets and malformed geometry', async () => {
    const altered = { ...source, tiles: [...source.tiles, { ...source.tiles[1]!, uuid: 'bad', x: -10 }], policies: { ...source.policies, bad: { visible: true, summary: null } } }
    const result = await projectViewer(altered, async () => '/uploads/SECRET.png')
    expect(result.omitted).toBe(3)
    expect(JSON.stringify(result)).not.toContain('SECRET.png')
  })
})

it('only includes a background after explicit sharing, without exposing its local identifier', async () => {
  const load = vi.fn().mockResolvedValue('data:image/png;base64,YWJj')
  const privateBoard = await projectViewer({ ...source, tiles: [], backgroundAssetId: 987, shareBackground: false }, load)
  expect(load).not.toHaveBeenCalled()
  expect(privateBoard.document.backgroundImage).toBeUndefined()
  const publicBoard = await projectViewer({ ...source, tiles: [], backgroundAssetId: 987, shareBackground: true, backgroundFit: 'contain', backgroundOpacity: 0.5 }, load)
  expect(publicBoard.backgroundFailed).toBe(false)
  expect(publicBoard.document.backgroundImage).toMatch(/^data:image/)
  expect(publicBoard.document.backgroundFit).toBe('contain')
  expect(JSON.stringify(publicBoard)).not.toContain('987')
  const missing = await projectViewer({ ...source, tiles: [], backgroundAssetId: 987, shareBackground: true }, async () => null)
  expect(missing.backgroundFailed).toBe(true)
  expect(missing.omitted).toBe(0)
  expect(missing.document.backgroundImage).toBeUndefined()
})
