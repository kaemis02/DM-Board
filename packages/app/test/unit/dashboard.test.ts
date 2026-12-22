import Database from 'better-sqlite3'
import { describe, expect, it } from 'vitest'
import { createBaselineSchema } from '../../server/utils/migrations'
import { createBoard, dashboardList, deleteFolder, duplicateBoard, getBoard, reorderDashboard, restoreDashboardResource, restoreFolder, saveBoardDocument, saveFolder, saveTile, trashDashboardResource, updateBoard } from '../../server/utils/dashboard'

const settings = { version: 1, grid: { size: 20, visible: true, snap: true }, background: { color: '#202124', fit: 'cover', opacity: 1 } }
const uuid = '12345678-1234-4123-8123-123456789012'
const tile = { uuid, kind: 'markdown', x: 20, y: 40, width: 240, height: 160, zIndex: 0, locked: false, data: { version: 1, markdown: 'Text' } }
describe('dashboard data operations', () => {
  it('isolates campaigns, rejects folder cycles and preserves individual trash state', () => {
    const db = new Database(':memory:')
    db.pragma('foreign_keys = ON')
    createBaselineSchema(db)
    const a = Number(db.prepare("INSERT INTO campaigns (name) VALUES ('A')").run().lastInsertRowid)
    const b = Number(db.prepare("INSERT INTO campaigns (name) VALUES ('B')").run().lastInsertRowid)
    const first = saveFolder(db, a, { name: 'First', parentId: null, order: 0 }) as { id: number }
    const child = saveFolder(db, a, { name: 'Child', parentId: first.id, order: 0 }) as { id: number }
    expect(() => saveFolder(db, a, { name: 'First', parentId: child.id, order: 0 }, first.id)).toThrow('cycle')
    expect(() => createBoard(db, b, { name: 'Board', folderId: first.id, order: 0 })).toThrow('Folder not found')
    const created = createBoard(db, a, { name: 'Board', folderId: first.id, order: 0 }) as { board: { id: number, width: number } }
    const boardId = created.board.id
    expect(() => getBoard(db, b, boardId)).toThrow('Board not found')
    const item = saveTile(db, a, boardId, tile) as { id: number }
    expect(() => saveTile(db, a, boardId, { ...tile, uuid: '22345678-1234-4123-8123-123456789012', x: created.board.width - tile.width + 1 })).toThrow('Invalid tile')
    expect(() => saveTile(db, a, boardId, { ...tile, uuid: '22345678-1234-4123-8123-123456789012', kind: 'image', data: { version: 1, assetId: 999 } })).toThrow('Image asset not found')
    updateBoard(db, a, boardId, { name: 'Renamed', folderId: child.id, order: 2, width: 1920, height: 1080, settings, backgroundAssetId: null, boardType: null, archived: true })
    expect(dashboardList(db, a).boards).toHaveLength(1)
    trashDashboardResource(db, a, boardId, item.id)
    expect(getBoard(db, a, boardId).tiles).toHaveLength(0)
    restoreDashboardResource(db, a, boardId, item.id)
    db.prepare("UPDATE boards SET visibility = 'viewer', viewer_summary = 'private' WHERE id = ?").run(boardId)
    db.prepare("UPDATE board_tiles SET visibility = 'viewer', viewer_summary = 'private' WHERE id = ?").run(item.id)
    const duplicate = duplicateBoard(db, a, boardId) as { board: { id: number }, tiles: Array<{ uuid: string }> }
    expect(duplicate.board.id).not.toBe(boardId)
    expect(duplicate.tiles).toHaveLength(1)
    expect(duplicate.tiles[0]!.uuid).not.toBe(uuid)
    expect(db.prepare('SELECT visibility, viewer_summary FROM boards WHERE id = ?').get(duplicate.board.id)).toEqual({ visibility: 'gm_only', viewer_summary: null })
    expect(db.prepare('SELECT visibility, viewer_summary FROM board_tiles WHERE board_id = ?').get(duplicate.board.id)).toEqual({ visibility: 'gm_only', viewer_summary: null })
    trashDashboardResource(db, a, boardId)
    expect(() => getBoard(db, a, boardId)).toThrow('Board not found')
    restoreDashboardResource(db, a, boardId)
    expect(getBoard(db, a, boardId).tiles).toHaveLength(1)
    deleteFolder(db, a, child.id)
    expect((getBoard(db, a, boardId).board as { folder_id: number | null }).folder_id).toBe(child.id)
    restoreFolder(db, a, child.id)
    expect(dashboardList(db, a).folders).toHaveLength(2)
    expect(db.pragma('foreign_key_check')).toEqual([])
    db.close()
  })
})

it('saves the board atomically and retries UUIDs without duplication', () => {
  const db = new Database(':memory:')
  db.pragma('foreign_keys = ON')
  createBaselineSchema(db)
  const campaignId = Number(db.prepare("INSERT INTO campaigns (name) VALUES ('Campaign')").run().lastInsertRowid)
  const created = createBoard(db, campaignId, { name: 'Initial', folderId: null, order: 0 }) as { board: { id: number } }
  const boardId = created.board.id
  const board = { name: 'Saved', folderId: null, order: 0, width: 1920, height: 1080, settings, backgroundAssetId: null, boardType: null, archived: false }
  saveBoardDocument(db, campaignId, boardId, { board, tiles: [tile] })
  saveBoardDocument(db, campaignId, boardId, { board, tiles: [tile] })
  expect(getBoard(db, campaignId, boardId).tiles).toHaveLength(1)
  expect(() => saveBoardDocument(db, campaignId, boardId, { board: { ...board, name: 'Bad' }, tiles: [{ ...tile, x: 1900 }] })).toThrow('Invalid')
  expect(() => saveBoardDocument(db, campaignId, boardId, { board: { ...board, settings: {} }, tiles: [tile] })).toThrow('Expected an object')
  expect((getBoard(db, campaignId, boardId).board as { name: string }).name).toBe('Saved')
  expect(getBoard(db, campaignId, boardId).tiles).toHaveLength(1)
  saveBoardDocument(db, campaignId, boardId, { board, tiles: [] })
  expect(getBoard(db, campaignId, boardId).tiles).toHaveLength(0)
  saveBoardDocument(db, campaignId, boardId, { board, tiles: [tile] })
  expect(getBoard(db, campaignId, boardId).tiles).toHaveLength(1)
  db.close()
})

it('reorders the complete sibling set atomically and rejects stale or foreign entries', () => {
  const db = new Database(':memory:')
  db.pragma('foreign_keys = ON')
  createBaselineSchema(db)
  const a = Number(db.prepare("INSERT INTO campaigns (name) VALUES ('A')").run().lastInsertRowid)
  const b = Number(db.prepare("INSERT INTO campaigns (name) VALUES ('B')").run().lastInsertRowid)
  const f = saveFolder(db, a, { name: 'Folder', parentId: null, order: 0 }) as { id: number }
  const created = createBoard(db, a, { name: 'Board', folderId: null, order: 1 }) as { board: { id: number } }
  const other = createBoard(db, b, { name: 'Other', folderId: null, order: 0 }) as { board: { id: number } }
  reorderDashboard(db, a, { parentId: null, items: [{ kind: 'board', id: created.board.id }, { kind: 'folder', id: f.id }] })
  expect((dashboardList(db, a).boards[0] as { display_order: number }).display_order).toBe(0)
  expect(() => reorderDashboard(db, a, { parentId: null, items: [{ kind: 'board', id: other.board.id }] })).toThrow()
  expect(() => reorderDashboard(db, a, { parentId: null, items: [{ kind: 'folder', id: f.id }] })).toThrow()
  expect((dashboardList(db, a).folders[0] as { display_order: number }).display_order).toBe(1)
  db.close()
})
