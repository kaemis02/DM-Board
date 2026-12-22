import { dirname } from 'node:path'
import { getDb, getCurrentVersion } from '../utils/db'
import { getDatabasePath, getUploadPath } from '../utils/paths'
import { BASELINE_SCHEMA_VERSION } from '../utils/migrations'
import { probeStorage } from '../utils/storage-health'

export default defineEventHandler(async (event) => {
  try {
    const db = getDb()
    db.prepare('SELECT 1 FROM campaigns LIMIT 1').get()
    db.prepare('SELECT 1 FROM assets LIMIT 1').get()
    db.prepare('SELECT 1 FROM boards LIMIT 1').get()
    const version = getCurrentVersion(db)
    if (version < BASELINE_SCHEMA_VERSION) throw new Error('Unsupported schema')
    const [data, uploads] = await Promise.all([
      probeStorage(dirname(getDatabasePath())),
      probeStorage(getUploadPath()),
    ])
    return { status: 'ok', schemaVersion: version, storage: { data, uploads } }
  }
  catch {
    setResponseStatus(event, 503)
    return { status: 'unhealthy' }
  }
})
