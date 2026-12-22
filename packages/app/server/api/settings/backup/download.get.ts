import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { backupFilePath } from '../../../utils/db'

export default defineEventHandler(async (event) => {
  const filename = getQuery(event).filename
  if (typeof filename !== 'string') throw createError({ statusCode: 400, message: 'Backup filename required' })
  let file: string
  try {
    file = backupFilePath(filename)
  }
  catch { throw createError({ statusCode: 400, message: 'Invalid backup filename' }) }
  try {
    const info = await stat(file)
    if (!info.isFile()) throw new Error('Not a file')
  }
  catch { throw createError({ statusCode: 404, message: 'Backup not found' }) }
  setHeader(event, 'Content-Type', 'application/vnd.sqlite3')
  setHeader(event, 'Content-Disposition', 'attachment; filename="' + filename + '"')
  setHeader(event, 'Cache-Control', 'no-store')
  return sendStream(event, createReadStream(file))
})
