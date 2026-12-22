import { getDb } from '../../../utils/db'

export default defineEventHandler((event) => {
  const db = getDb()
  const tabId = getRouterParam(event, 'tabId')

  if (!tabId) throw createError({ statusCode: 400, message: 'tabId is required' })

  const tab = db.prepare('SELECT id FROM reference_tabs WHERE id = ?').get(tabId)
  if (!tab) throw createError({ statusCode: 404, message: 'Tab not found' })

  db.prepare('DELETE FROM reference_tabs WHERE id = ?').run(tabId)
  return { success: true }
})
