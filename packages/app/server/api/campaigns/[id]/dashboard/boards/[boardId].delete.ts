import { getDb } from '../../../../../utils/db'

export default defineEventHandler((event) => {
  const campaignId = Number(getRouterParam(event, 'id'))
  const boardId = Number(getRouterParam(event, 'boardId'))
  const db = getDb()
  if (!db.prepare('SELECT 1 FROM campaigns WHERE id = ? AND deleted_at IS NULL').get(campaignId)) {
    throw Object.assign(new Error('Campaign not found'), { statusCode: 404 })
  }
  if (!db.prepare('SELECT 1 FROM boards WHERE id = ? AND campaign_id = ? AND deleted_at IS NULL').get(boardId, campaignId)) {
    throw Object.assign(new Error('Board not found'), { statusCode: 404 })
  }
  db.prepare('DELETE FROM board_tiles WHERE board_id = ?').run(boardId)
  db.prepare('DELETE FROM boards WHERE id = ? AND campaign_id = ?').run(boardId, campaignId)
  return { ok: true }
})
