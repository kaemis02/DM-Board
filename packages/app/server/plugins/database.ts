import { runScheduledBackup } from '../utils/backup-scheduler'
import { getDb } from '../utils/db'
import { runMigrations } from '../utils/migrations'
import { seedMonstersIfEmpty, seedSystemMonstersIfEmpty } from '../utils/monsters-seed'

export default defineNitroPlugin(async (nitroApp) => {
  console.log('🗄️  Initializing database...')

  const db = getDb()

  // Run migrations
  await runMigrations(db)

  // Seed and repair the bundled monster compendia before serving requests.
  // Both operations are local-only and never contact an external service.
  try { await seedMonstersIfEmpty(db) }
  catch (e) { console.warn('Monster seed skipped:', e) }
  try { await seedSystemMonstersIfEmpty(db) }
  catch (e) { console.warn('System monster seed skipped:', e) }

  const tick = () => {
    try {
      runScheduledBackup(getDb())
    }
    catch (error) { console.error('Automatic backup failed:', error) }
  }
  tick()
  const timer = setInterval(tick, 60_000)
  timer.unref()
  nitroApp.hooks.hook('close', () => clearInterval(timer))
  console.log('✅ Database ready')
})
