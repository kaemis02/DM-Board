import { backupFilePath, validateBackup } from '../../../utils/db'

export default defineEventHandler(async (event) => {
  const body = await readBody<{ filename?: string }>(event)
  if (typeof body?.filename !== 'string') throw createError({ statusCode: 400, message: 'Backup filename required' })
  try {
    return validateBackup(backupFilePath(body.filename))
  }
  catch { throw createError({ statusCode: 400, message: 'Invalid backup filename' }) }
})
