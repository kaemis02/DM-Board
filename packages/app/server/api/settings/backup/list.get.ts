import { readdir, stat } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { getDatabasePath } from '../../../utils/paths'
import { backupFilePath } from '../../../utils/db'

export default defineEventHandler(async () => {
  const directory = join(dirname(getDatabasePath()), 'backups')
  const names = await readdir(directory)
  const files = await Promise.all(names.map(async (name) => {
    try {
      const file = backupFilePath(name)
      const info = await stat(file)
      return info.isFile() ? { name, sizeBytes: info.size, createdAt: info.mtime.toISOString() } : null
    }
    catch { return null }
  }))
  return files.filter(file => file !== null).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
})
