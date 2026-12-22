import { getDb } from '../../utils/db'

function safeJson(val: unknown) {
  if (typeof val === 'string') {
    try { return JSON.parse(val) } catch { return val }
  }
  return val
}

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || id < 1) throw createError({ statusCode: 400, message: 'Invalid monster id' })

  const db = getDb()
  const row = db.prepare('SELECT * FROM monsters WHERE id = ?').get(id) as Record<string, unknown> | undefined
  if (!row) throw createError({ statusCode: 404, message: 'Monster not found' })

  // Parse JSON text columns and normalize languages to string
  const JSON_COLS = ['speed', 'skills', 'condition_immunities', 'special_abilities', 'actions', 'bonus_actions', 'reactions', 'legendary_actions']
  for (const col of JSON_COLS) {
    if (col in row) row[col] = safeJson(row[col])
  }

  // Bundled D&D data may store languages as {"as_string":"...","data":[...]}
  const langs = safeJson(row.languages)
  row.languages = typeof langs === 'object' && langs !== null && 'as_string' in langs
    ? (langs as { as_string: string }).as_string
    : langs

  return row
})
