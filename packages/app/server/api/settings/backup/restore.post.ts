import { basename } from 'node:path'
import { backupFilePath, getDb, restoreBackup } from '../../../utils/db'
import { BASELINE_SCHEMA_VERSION, runMigrations } from '../../../utils/migrations'

export default defineEventHandler(async (event) => {
  // Nuxt development may own several connections. Restore is supported in the single-process production server.
  if (process.env.NODE_ENV !== 'production') throw createError({ statusCode: 409, message: 'Restore requires the production server' })
  const origin = getHeader(event, 'origin')
  if (origin && origin !== getRequestURL(event).origin) throw createError({ statusCode: 403, message: 'Cross-origin restore rejected' })
  const body = await readBody<{ filename?: string, confirm?: string }>(event)
  if (typeof body?.filename !== 'string' || body.confirm !== body.filename) throw createError({ statusCode: 400, message: 'Explicit backup filename confirmation required' })
  let filename: string
  try {
    filename = backupFilePath(body.filename)
  }
  catch { throw createError({ statusCode: 400, message: 'Invalid backup filename' }) }
  const result = restoreBackup(filename, BASELINE_SCHEMA_VERSION)
  try {
    await runMigrations(getDb())
  }
  catch (error) {
    restoreBackup(result.safetyBackup, BASELINE_SCHEMA_VERSION)
    throw error
  }
  return { success: true, restoredVersion: BASELINE_SCHEMA_VERSION, safetyBackup: basename(result.safetyBackup) }
})
