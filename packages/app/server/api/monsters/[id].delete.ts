import { getDb } from '../../utils/db'

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  if (!id) throw createError({ statusCode: 400, message: 'Invalid monster id' })

  const db = getDb()
  const monster = db.prepare('SELECT source FROM monsters WHERE id = ?').get(id) as { source: string } | undefined
  if (!monster) throw createError({ statusCode: 404, message: 'Monster not found' })
  const bundledSources = ['srd', 'pf2e-local', 'savage-worlds-local']
  if (bundledSources.includes(monster.source)) throw createError({ statusCode: 403, message: 'Cannot delete bundled monsters' })

  db.prepare('DELETE FROM monsters WHERE id = ? AND source NOT IN (?, ?, ?)').run(id, ...bundledSources)
  return { ok: true }
})
