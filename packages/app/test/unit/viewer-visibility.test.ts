import Database from 'better-sqlite3'
import { expect, it } from 'vitest'
import { createBaselineSchema } from '../../server/utils/migrations'
import { createBoard, saveTile, setTileViewerPolicy } from '../../server/utils/dashboard'

it('requires explicit viewer sharing and checks campaign and tile ownership', () => {
  const db = new Database(':memory:')
  db.pragma('foreign_keys = ON')
  createBaselineSchema(db)
  const a = Number(db.prepare("INSERT INTO campaigns (name) VALUES ('A')").run().lastInsertRowid)
  const b = Number(db.prepare("INSERT INTO campaigns (name) VALUES ('B')").run().lastInsertRowid)
  const board = createBoard(db, a, { name: 'Board', folderId: null, order: 0 }).board as { id: number }
  const uuid = '12345678-1234-4123-8123-123456789012'
  saveTile(db, a, board.id, { uuid, kind: 'markdown', x: 0, y: 0, width: 200, height: 100, zIndex: 0, locked: false, data: { version: 1, markdown: 'private' } })
  expect(db.prepare('SELECT visibility, viewer_summary FROM board_tiles WHERE uuid = ?').get(uuid)).toEqual({ visibility: 'gm_only', viewer_summary: null })
  expect(() => setTileViewerPolicy(db, b, board.id, { uuid, visible: true, summary: 'Public' })).toThrow('Board not found')
  expect(() => setTileViewerPolicy(db, a, board.id, { uuid, visible: true, summary: 'x'.repeat(10001) })).toThrow('Invalid')
  setTileViewerPolicy(db, a, board.id, { uuid, visible: true, summary: 'Public' })
  expect(db.prepare('SELECT visibility, viewer_summary FROM board_tiles WHERE uuid = ?').get(uuid)).toEqual({ visibility: 'viewer', viewer_summary: 'Public' })
  setTileViewerPolicy(db, a, board.id, { uuid, visible: false, summary: null })
  expect(db.prepare('SELECT visibility FROM board_tiles WHERE uuid = ?').get(uuid)).toEqual({ visibility: 'gm_only' })
  db.close()
})
