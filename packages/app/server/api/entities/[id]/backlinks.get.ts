import { getDb } from '../../../utils/db'

export default defineEventHandler((event) => {
  const db = getDb()
  const entityId = Number(getRouterParam(event, 'id'))

  if (isNaN(entityId) || entityId < 1) {
    throw createError({ statusCode: 400, message: 'Invalid entity ID' })
  }

  const rows = db.prepare(`
    SELECT
      bt.id,
      bt.uuid,
      bt.kind,
      bt.data_json,
      b.id AS board_id,
      b.uuid AS board_uuid,
      b.name AS board_name
    FROM board_tiles bt
    JOIN boards b ON b.id = bt.board_id
    WHERE bt.deleted_at IS NULL
      AND b.deleted_at IS NULL
      AND bt.kind IN ('npc', 'location', 'item', 'lore', 'encounter')
      AND JSON_EXTRACT(bt.data_json, '$.entityId') = ?
    ORDER BY b.name, bt.id
  `).all(entityId) as Array<{
    id: number
    uuid: string | null
    kind: string
    data_json: string
    board_id: number
    board_uuid: string | null
    board_name: string
  }>

  return rows.map(r => ({
    tileId: r.id,
    tileUuid: r.uuid,
    kind: r.kind,
    boardId: r.board_id,
    boardUuid: r.board_uuid,
    boardName: r.board_name,
  }))
})
