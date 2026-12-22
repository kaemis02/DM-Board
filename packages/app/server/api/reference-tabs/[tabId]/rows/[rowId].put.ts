import { getDb } from '../../../../utils/db'

export default defineEventHandler(async (event) => {
  const db = getDb()
  const rowId = getRouterParam(event, 'rowId')
  const body = await readBody<{ data: Record<string, string> }>(event)

  if (!rowId) throw createError({ statusCode: 400, message: 'rowId is required' })

  const row = db.prepare('SELECT id FROM reference_tab_rows WHERE id = ?').get(rowId)
  if (!row) throw createError({ statusCode: 404, message: 'Row not found' })

  db.prepare('UPDATE reference_tab_rows SET data = ? WHERE id = ?').run(JSON.stringify(body.data ?? {}), rowId)

  const updated = db.prepare('SELECT * FROM reference_tab_rows WHERE id = ?').get(rowId) as Record<string, unknown>
  return { ...updated, data: JSON.parse(updated.data as string) as Record<string, string> }
})
