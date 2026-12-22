import type Database from 'better-sqlite3'
import { randomUUID } from 'node:crypto'
import { isBoardPreset, validateBoardTile, type BoardTile } from '../../types/board'

function fail(statusCode: number, message: string): never {
  throw Object.assign(new Error(message), { statusCode, statusMessage: message })
}
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return fail(400, 'Expected an object')
  return value as Record<string, unknown>
}
function id(value: unknown): number {
  const number = Number(value)
  if (!Number.isSafeInteger(number) || number < 1) return fail(400, 'Invalid identifier')
  return number
}
function name(value: unknown): string {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > 200) return fail(400, 'Invalid name')
  return value.trim()
}
function order(value: unknown): number {
  if (!Number.isSafeInteger(value) || (value as number) < 0 || (value as number) > 1_000_000) return fail(400, 'Invalid order')
  return value as number
}
function campaign(db: Database.Database, campaignId: number) {
  if (!db.prepare('SELECT 1 FROM campaigns WHERE id = ? AND deleted_at IS NULL').get(id(campaignId))) fail(404, 'Campaign not found')
}
function folder(db: Database.Database, campaignId: number, folderId: unknown): number | null {
  if (folderId === null) return null
  const value = id(folderId)
  if (!db.prepare('SELECT 1 FROM board_folders WHERE id = ? AND campaign_id = ? AND deleted_at IS NULL').get(value, campaignId)) fail(404, 'Folder not found')
  return value
}
function board(db: Database.Database, campaignId: number, boardId: number) {
  const row = db.prepare('SELECT * FROM boards WHERE id = ? AND campaign_id = ? AND deleted_at IS NULL').get(id(boardId), campaignId) as Record<string, unknown> | undefined
  if (!row) return fail(404, 'Board not found')
  return row
}
function asset(db: Database.Database, campaignId: number, assetId: unknown): number | null {
  if (assetId === null) return null
  const value = id(assetId)
  if (!db.prepare("SELECT 1 FROM assets WHERE id = ? AND (campaign_id = ? OR campaign_id IS NULL) AND deleted_at IS NULL AND mime_type LIKE 'image/%'").get(value, campaignId)) fail(404, 'Image asset not found')
  return value
}

export function dashboardList(db: Database.Database, campaignId: number) {
  campaign(db, campaignId)
  return {
    folders: db.prepare('SELECT * FROM board_folders WHERE campaign_id = ? AND deleted_at IS NULL ORDER BY display_order, id').all(campaignId),
    boards: db.prepare(`
      SELECT b.*, a.storage_key AS background_storage_key
      FROM boards b
      LEFT JOIN assets a ON a.id = b.background_asset_id AND a.deleted_at IS NULL
      WHERE b.campaign_id = ? AND b.deleted_at IS NULL
      ORDER BY b.display_order, b.id
    `).all(campaignId),
    trashedFolders: db.prepare('SELECT * FROM board_folders WHERE campaign_id = ? AND deleted_at IS NOT NULL ORDER BY id').all(campaignId),
    trashedBoards: db.prepare('SELECT * FROM boards WHERE campaign_id = ? AND deleted_at IS NOT NULL ORDER BY id').all(campaignId),
    trashedTiles: db.prepare('SELECT t.* FROM board_tiles t JOIN boards b ON b.id = t.board_id WHERE b.campaign_id = ? AND t.deleted_at IS NOT NULL ORDER BY t.id').all(campaignId),
  }
}
export function saveFolder(db: Database.Database, campaignId: number, input: unknown, folderId?: number) {
  campaign(db, campaignId)
  const body = object(input), title = name(body.name), parentId = folder(db, campaignId, body.parentId), position = order(body.order)
  if (folderId === undefined) {
    const result = db.prepare('INSERT INTO board_folders (campaign_id, name, parent_id, display_order) VALUES (?, ?, ?, ?)').run(campaignId, title, parentId, position)
    return db.prepare('SELECT * FROM board_folders WHERE id = ?').get(result.lastInsertRowid)
  }
  folder(db, campaignId, folderId)
  let ancestor = parentId
  const visited = new Set<number>()
  while (ancestor !== null) {
    if (ancestor === folderId || visited.has(ancestor)) fail(400, 'Folder cycle')
    visited.add(ancestor)
    const row = db.prepare('SELECT parent_id FROM board_folders WHERE id = ? AND campaign_id = ? AND deleted_at IS NULL').get(ancestor, campaignId) as { parent_id: number | null } | undefined
    if (!row) return fail(400, 'Invalid folder hierarchy')
    ancestor = row.parent_id
  }
  db.prepare('UPDATE board_folders SET name = ?, parent_id = ?, display_order = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(title, parentId, position, folderId)
  return db.prepare('SELECT * FROM board_folders WHERE id = ?').get(folderId)
}
export function deleteFolder(db: Database.Database, campaignId: number, folderId: number) {
  campaign(db, campaignId)
  folder(db, campaignId, folderId)
  db.prepare('UPDATE board_folders SET deleted_at = CURRENT_TIMESTAMP WHERE id = ? AND campaign_id = ?').run(folderId, campaignId)
}
export function restoreFolder(db: Database.Database, campaignId: number, folderId: number) {
  campaign(db, campaignId)
  const result = db.prepare('UPDATE board_folders SET deleted_at = NULL WHERE id = ? AND campaign_id = ? AND deleted_at IS NOT NULL').run(id(folderId), campaignId)
  if (!result.changes) fail(404, 'Trashed folder not found')
}
export function createBoard(db: Database.Database, campaignId: number, input: unknown) {
  campaign(db, campaignId)
  const body = object(input), title = name(body.name), folderId = folder(db, campaignId, body.folderId), position = order(body.order)
  const result = db.prepare('INSERT INTO boards (campaign_id, name, folder_id, display_order) VALUES (?, ?, ?, ?)').run(campaignId, title, folderId, position)
  return getBoard(db, campaignId, Number(result.lastInsertRowid))
}
export function getBoard(db: Database.Database, campaignId: number, boardId: number) {
  campaign(db, campaignId)
  return { board: board(db, campaignId, boardId), tiles: db.prepare('SELECT * FROM board_tiles WHERE board_id = ? AND deleted_at IS NULL ORDER BY z_index, id').all(boardId), assets: db.prepare("SELECT id, storage_key FROM assets WHERE (campaign_id = ? OR campaign_id IS NULL) AND deleted_at IS NULL AND (mime_type LIKE 'image/%' OR mime_type = 'application/pdf')").all(campaignId) }
}
export function updateBoard(db: Database.Database, campaignId: number, boardId: number, input: unknown) {
  campaign(db, campaignId)
  board(db, campaignId, boardId)
  const body = object(input), title = name(body.name), folderId = folder(db, campaignId, body.folderId), position = order(body.order)
  if (!isBoardPreset({ width: Number(body.width), height: Number(body.height) })) fail(400, 'Invalid board size')
  if (typeof body.settings !== 'object' || body.settings === null || JSON.stringify(body.settings).length > 500000) fail(400, 'Invalid board settings')
  const settings = object(body.settings), grid = object(settings.grid), background = object(settings.background)
  if (settings.version !== 1 || grid.size !== 20 || typeof grid.visible !== 'boolean' || typeof grid.snap !== 'boolean'
    || typeof background.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(background.color)
    || !['cover', 'contain', 'stretch'].includes(String(background.fit)) || typeof background.opacity !== 'number' || background.opacity < 0 || background.opacity > 1
    || (background.viewerVisible !== undefined && typeof background.viewerVisible !== 'boolean')) fail(400, 'Invalid board settings')
  if (settings.fog !== undefined) {
    const fog = settings.fog as Record<string, unknown>
    if (typeof fog !== 'object' || fog === null || !Array.isArray(fog.cells) || fog.cells.some((n: unknown) => typeof n !== 'number' || !Number.isInteger(n))) fail(400, 'Invalid fog settings')
  }
  const backgroundId = asset(db, campaignId, body.backgroundAssetId)
  if (body.boardType !== null && (typeof body.boardType !== 'string' || body.boardType.length > 100)) fail(400, 'Invalid board type')
  if (typeof body.archived !== 'boolean') fail(400, 'Invalid archive state')
  const tooLarge = db.prepare('SELECT 1 FROM board_tiles WHERE board_id = ? AND deleted_at IS NULL AND (x + width > ? OR y + height > ?)').get(boardId, body.width, body.height)
  if (tooLarge) fail(400, 'Board size would clip tiles')
  db.prepare('UPDATE boards SET name = ?, folder_id = ?, display_order = ?, width = ?, height = ?, settings_json = ?, background_asset_id = ?, board_type = ?, archived_at = CASE WHEN ? THEN COALESCE(archived_at, CURRENT_TIMESTAMP) ELSE NULL END, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND campaign_id = ?')
    .run(title, folderId, position, body.width, body.height, JSON.stringify(settings), backgroundId, body.boardType, body.archived ? 1 : 0, boardId, campaignId)
  return getBoard(db, campaignId, boardId)
}
export function saveTile(db: Database.Database, campaignId: number, boardId: number, input: unknown, tileId?: number) {
  campaign(db, campaignId)
  const owner = board(db, campaignId, boardId), tile = object(input) as unknown as BoardTile
  if (!validateBoardTile(tile, { width: Number(owner.width), height: Number(owner.height) })) fail(400, 'Invalid tile')
  if (tile.kind === 'image') asset(db, campaignId, tile.data.assetId)
  const args = [tile.kind, JSON.stringify(tile.data), tile.x, tile.y, tile.width, tile.height, tile.zIndex, tile.locked ? 1 : 0]
  if (tileId === undefined) {
    if (db.prepare('SELECT 1 FROM board_tiles WHERE uuid = ?').get(tile.uuid)) fail(409, 'Tile UUID already exists')
    const result = db.prepare('INSERT INTO board_tiles (board_id, uuid, kind, data_json, x, y, width, height, z_index, locked) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(boardId, tile.uuid || randomUUID(), ...args)
    return db.prepare('SELECT * FROM board_tiles WHERE id = ?').get(result.lastInsertRowid)
  }
  const result = db.prepare('UPDATE board_tiles SET kind = ?, data_json = ?, x = ?, y = ?, width = ?, height = ?, z_index = ?, locked = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND board_id = ? AND uuid = ? AND deleted_at IS NULL').run(...args, id(tileId), boardId, tile.uuid)
  if (!result.changes) fail(404, 'Tile not found')
  return db.prepare('SELECT * FROM board_tiles WHERE id = ?').get(tileId)
}
export function trashDashboardResource(db: Database.Database, campaignId: number, boardId: number, tileId?: number) {
  campaign(db, campaignId)
  board(db, campaignId, boardId)
  const result = tileId === undefined
    ? db.prepare('UPDATE boards SET deleted_at = CURRENT_TIMESTAMP WHERE id = ? AND campaign_id = ?').run(boardId, campaignId)
    : db.prepare('UPDATE board_tiles SET deleted_at = CURRENT_TIMESTAMP WHERE id = ? AND board_id = ? AND deleted_at IS NULL').run(id(tileId), boardId)
  if (!result.changes) fail(404, 'Resource not found')
}

export function restoreDashboardResource(db: Database.Database, campaignId: number, boardId: number, tileId?: number) {
  campaign(db, campaignId)
  if (tileId !== undefined) board(db, campaignId, boardId)
  const result = tileId === undefined
    ? db.prepare('UPDATE boards SET deleted_at = NULL WHERE id = ? AND campaign_id = ? AND deleted_at IS NOT NULL').run(id(boardId), campaignId)
    : db.prepare('UPDATE board_tiles SET deleted_at = NULL WHERE id = ? AND board_id = ? AND deleted_at IS NOT NULL').run(id(tileId), boardId)
  if (!result.changes) fail(404, 'Trashed resource not found')
}
export function duplicateBoard(db: Database.Database, campaignId: number, boardId: number) {
  campaign(db, campaignId)
  board(db, campaignId, boardId)
  return db.transaction(() => {
    const result = db.prepare(`INSERT INTO boards (campaign_id, name, width, height, background_asset_id, folder_id, board_type, display_order, settings_json, visibility, viewer_summary)
      SELECT campaign_id, substr(name || ' copy', 1, 200), width, height, background_asset_id, folder_id, board_type, display_order, settings_json, 'gm_only', NULL
      FROM boards WHERE id = ? AND campaign_id = ? AND deleted_at IS NULL`).run(boardId, campaignId)
    const newId = Number(result.lastInsertRowid)
    db.prepare(`INSERT INTO board_tiles (board_id, kind, data_json, x, y, width, height, z_index, locked, schema_version, visibility, viewer_summary)
      SELECT ?, kind, data_json, x, y, width, height, z_index, locked, schema_version, 'gm_only', NULL
      FROM board_tiles WHERE board_id = ? AND deleted_at IS NULL`).run(newId, boardId)
    return getBoard(db, campaignId, newId)
  })()
}

/** Atomically replace visible tile state; UUIDs make retries safe after a lost response. */
export function saveBoardDocument(db: Database.Database, campaignId: number, boardId: number, input: unknown) {
  campaign(db, campaignId)
  board(db, campaignId, boardId)
  const body = object(input)
  if (!Array.isArray(body.tiles) || body.tiles.length > 500) fail(400, 'Invalid tile list')
  const boardInput = object(body.board)
  const size = { width: Number(boardInput.width), height: Number(boardInput.height) }
  if (!isBoardPreset(size)) fail(400, 'Invalid board size')
  const tiles = body.tiles as BoardTile[], uuids = new Set<string>()
  for (const tile of tiles) {
    if (!validateBoardTile(tile, size) || uuids.has(tile.uuid)) fail(400, 'Invalid or duplicate tile')
    uuids.add(tile.uuid)
    if (tile.kind === 'image') asset(db, campaignId, tile.data.assetId)
    const existing = db.prepare('SELECT board_id FROM board_tiles WHERE uuid = ?').get(tile.uuid) as { board_id: number } | undefined
    if (existing && existing.board_id !== boardId) fail(409, 'Tile UUID belongs to another board')
  }
  return db.transaction(() => {
    db.prepare('UPDATE board_tiles SET deleted_at = CURRENT_TIMESTAMP WHERE board_id = ? AND deleted_at IS NULL').run(boardId)
    updateBoard(db, campaignId, boardId, boardInput)
    const find = db.prepare('SELECT id FROM board_tiles WHERE uuid = ? AND board_id = ?')
    const update = db.prepare('UPDATE board_tiles SET kind = ?, data_json = ?, x = ?, y = ?, width = ?, height = ?, z_index = ?, locked = ?, deleted_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
    const insert = db.prepare('INSERT INTO board_tiles (board_id, uuid, kind, data_json, x, y, width, height, z_index, locked) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    for (const tile of tiles) {
      const existing = find.get(tile.uuid, boardId) as { id: number } | undefined
      const values = [tile.kind, JSON.stringify(tile.data), tile.x, tile.y, tile.width, tile.height, tile.zIndex, tile.locked ? 1 : 0]
      if (existing) update.run(...values, existing.id)
      else insert.run(boardId, tile.uuid, ...values)
    }
    return getBoard(db, campaignId, boardId)
  })()
}

/** Reorder a complete sibling set in one transaction to avoid partial tree order. */
export function reorderDashboard(db: Database.Database, campaignId: number, input: unknown) {
  campaign(db, campaignId)
  const body = object(input), parentId = folder(db, campaignId, body.parentId)
  if (!Array.isArray(body.items) || body.items.length > 1000) fail(400, 'Invalid order')
  const expected = new Set<string>([
    ...(db.prepare('SELECT id FROM board_folders WHERE campaign_id = ? AND parent_id IS ? AND deleted_at IS NULL').all(campaignId, parentId) as Array<{ id: number }>).map(row => `folder:${row.id}`),
    ...(db.prepare('SELECT id FROM boards WHERE campaign_id = ? AND folder_id IS ? AND deleted_at IS NULL').all(campaignId, parentId) as Array<{ id: number }>).map(row => `board:${row.id}`),
  ])
  const entries = body.items.map((value) => {
    const item = object(value)
    if (item.kind !== 'folder' && item.kind !== 'board') fail(400, 'Invalid order entry')
    const itemId = id(item.id), key = `${item.kind}:${itemId}`
    if (!expected.delete(key)) fail(400, 'Invalid order entry')
    return { kind: item.kind, id: itemId }
  })
  if (expected.size) fail(409, 'Folder contents changed')
  db.transaction(() => {
    for (const [position, entry] of entries.entries()) {
      if (entry.kind === 'folder') db.prepare('UPDATE board_folders SET display_order = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND campaign_id = ?').run(position, entry.id, campaignId)
      else db.prepare('UPDATE boards SET display_order = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND campaign_id = ?').run(position, entry.id, campaignId)
    }
  })()
}

/** Explicit sharing is separate from ordinary board saves and defaults to private. */
export function setTileViewerPolicy(db: Database.Database, campaignId: number, boardId: number, input: unknown) {
  campaign(db, campaignId)
  board(db, campaignId, boardId)
  const body = object(input)
  if (typeof body.uuid !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.uuid)
    || typeof body.visible !== 'boolean' || (body.summary !== null && (typeof body.summary !== 'string' || body.summary.length > 10000))
    || Object.keys(body).some(key => !['uuid', 'visible', 'summary'].includes(key))) fail(400, 'Invalid viewer policy')
  const result = db.prepare('UPDATE board_tiles SET visibility = ?, viewer_summary = ?, updated_at = CURRENT_TIMESTAMP WHERE board_id = ? AND uuid = ? AND deleted_at IS NULL')
    .run(body.visible ? 'viewer' : 'gm_only', body.summary, boardId, body.uuid)
  if (!result.changes) fail(404, 'Tile not found')
  return { visible: body.visible, summary: body.summary }
}
