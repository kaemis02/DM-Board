import { getDb } from '../../../../utils/db'

export default defineEventHandler((event) => {
  const db = getDb()
  const rowId = getRouterParam(event, 'rowId')

  if (!rowId) throw createError({ statusCode: 400, message: 'rowId is required' })

  db.prepare('DELETE FROM reference_tab_rows WHERE id = ?').run(rowId)
  return { success: true }
})
