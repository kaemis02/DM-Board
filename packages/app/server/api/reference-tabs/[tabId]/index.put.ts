import { getDb } from '../../../utils/db'

export default defineEventHandler(async (event) => {
  const db = getDb()
  const tabId = getRouterParam(event, 'tabId')
  const body = await readBody<{ name?: string, columns?: string[], sort_order?: number }>(event)

  if (!tabId) throw createError({ statusCode: 400, message: 'tabId is required' })

  const tab = db.prepare('SELECT id FROM reference_tabs WHERE id = ?').get(tabId)
  if (!tab) throw createError({ statusCode: 404, message: 'Tab not found' })

  const fields: string[] = []
  const values: unknown[] = []

  if (body.name !== undefined) {
    fields.push('name = ?')
    values.push(body.name.trim())
  }
  if (body.columns !== undefined) {
    fields.push('columns = ?')
    values.push(JSON.stringify(body.columns))
  }
  if (body.sort_order !== undefined) {
    fields.push('sort_order = ?')
    values.push(body.sort_order)
  }

  if (!fields.length) throw createError({ statusCode: 400, message: 'Nothing to update' })

  values.push(tabId)
  db.prepare(`UPDATE reference_tabs SET ${fields.join(', ')} WHERE id = ?`).run(...values)

  const updated = db.prepare('SELECT * FROM reference_tabs WHERE id = ?').get(tabId) as Record<string, unknown>
  return { ...updated, columns: JSON.parse(updated.columns as string) as string[] }
})
