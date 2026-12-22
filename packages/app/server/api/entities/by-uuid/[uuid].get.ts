import { getDb } from '../../../utils/db'

export default defineEventHandler((event) => {
  const db = getDb()
  const uuid = getRouterParam(event, 'uuid')

  if (!uuid || typeof uuid !== 'string') {
    throw createError({ statusCode: 400, message: 'Invalid UUID' })
  }

  const row = db.prepare('SELECT id FROM entities WHERE uuid = ? AND deleted_at IS NULL').get(uuid) as { id: number } | undefined

  if (!row) {
    throw createError({ statusCode: 404, message: 'Entity not found' })
  }

  return { id: row.id }
})
