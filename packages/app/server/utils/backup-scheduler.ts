import { readdirSync, statSync, unlinkSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type Database from 'better-sqlite3'
import { createBackup } from './db'
import { getDatabasePath } from './paths'
import { readBackupSchedule, readSetting, writeSetting } from './settings'

/** Only automatic snapshots are subject to retention. Manual/migration/safety copies survive. */
export function runScheduledBackup(db: Database.Database, now = Date.now()): string | null {
  const schedule = readBackupSchedule(db)
  if (!schedule.enabled) return null
  const last = Number(readSetting(db, 'backup.lastAutomaticAt'))
  if (last > 0 && now >= last && now - last < schedule.frequencyHours * 3_600_000) return null
  const backup = createBackup(db, 'automatic')
  writeSetting(db, 'backup.lastAutomaticAt', String(now))
  const directory = join(dirname(db.name === ':memory:' ? getDatabasePath() : db.name), 'backups')
  const automatic = readdirSync(directory)
    .filter(name => /^eboard-automatic-[a-zA-Z0-9-]+\.db$/.test(name) && join(directory, name) !== backup)
    .map(name => ({ name, modified: statSync(join(directory, name)).mtimeMs }))
    .sort((a, b) => b.modified - a.modified || b.name.localeCompare(a.name))
  for (const file of automatic.slice(schedule.retentionCount - 1)) {
    unlinkSync(join(directory, file.name))
  }
  return backup
}
