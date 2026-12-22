import { BASELINE_SCHEMA_VERSION } from '../../server/utils/migrations'
import { seedRepresentativeCampaign } from '../fixtures/representative-campaign'
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let directory: string
let database: typeof import('../../server/utils/db')
let scheduler: typeof import('../../server/utils/backup-scheduler')
let settings: typeof import('../../server/utils/settings')
beforeEach(async () => {
  vi.resetModules()
  directory = await mkdtemp(join(tmpdir(), 'eboard-backup-'))
  vi.stubEnv('DATABASE_PATH', join(directory, 'campaign.db'))
  database = await import('../../server/utils/db')
  settings = await import('../../server/utils/settings')
  scheduler = await import('../../server/utils/backup-scheduler')
  const { createBaselineSchema } = await import('../../server/utils/migrations')
  createBaselineSchema(database.getDb())
})
afterEach(async () => {
  database.closeDb()
  vi.unstubAllEnvs()
  await rm(directory, { recursive: true, force: true })
})

describe('SQLite backup lifecycle', () => {
  it('includes committed WAL data and restores through a fresh connection with a safety snapshot', () => {
    const db = database.getDb()
    db.prepare("INSERT INTO campaigns (name) VALUES ('Before')").run()
    const backup = database.createBackup()
    expect(database.validateBackup(backup)).toMatchObject({ valid: true, version: BASELINE_SCHEMA_VERSION })
    db.prepare("UPDATE campaigns SET name = 'After'").run()
    const result = database.restoreBackup(backup, BASELINE_SCHEMA_VERSION)
    expect(database.getDb()).not.toBe(db)
    expect(database.getDb().prepare('SELECT name FROM campaigns').get()).toEqual({ name: 'Before' })
    expect(database.validateBackup(result.safetyBackup).valid).toBe(true)
    // Rollback restores the state that existed immediately before restoration.
    database.restoreBackup(result.safetyBackup, BASELINE_SCHEMA_VERSION)
    expect(database.getDb().prepare('SELECT name FROM campaigns').get()).toEqual({ name: 'After' })
  })

  it('rejects corrupt/future backups and path traversal without changing current data', async () => {
    const corrupt = join(directory, 'corrupt.db')
    await writeFile(corrupt, 'not sqlite')
    expect(database.validateBackup(corrupt)).toEqual({ valid: false })
    expect(() => database.restoreBackup(corrupt, BASELINE_SCHEMA_VERSION)).toThrow()
    expect(() => database.backupFilePath('../campaign.db')).toThrow()
    expect(() => database.backupFilePath('C:\\campaign.db')).toThrow()
    const backup = database.createBackup()
    expect(() => database.restoreBackup(backup, BASELINE_SCHEMA_VERSION - 1)).toThrow()
    expect(database.getDb().open).toBe(true)
  })

  it('is disabled by default, respects cadence and retains only automatic copies', async () => {
    const db = database.getDb()
    expect(scheduler.runScheduledBackup(db, 10_000)).toBeNull()
    expect(await readdir(join(directory, 'backups'))).toEqual([])
    const manual = database.createBackup(db)
    const migration = database.createBackup(db, 'migration')
    settings.writeSetting(db, 'backup.schedule', JSON.stringify({ enabled: true, frequencyHours: 1, retentionCount: 1 }))
    expect(scheduler.runScheduledBackup(db, 10_000)).toBeTruthy()
    expect(scheduler.runScheduledBackup(db, 11_000)).toBeNull()
    expect(scheduler.runScheduledBackup(db, 3_610_000)).toBeTruthy()
    const files = await readdir(join(directory, 'backups'))
    expect(files.filter(file => file.startsWith('eboard-automatic-'))).toHaveLength(1)
    expect(database.validateBackup(manual).valid).toBe(true)
    expect(database.validateBackup(migration).valid).toBe(true)
  })

  it('validates schedules and safely falls back for malformed stored preferences', () => {
    for (const value of [null, {}, { enabled: true, frequencyHours: 0, retentionCount: 1 }, { enabled: true, frequencyHours: 1, retentionCount: 101 }]) {
      expect(settings.validateBackupSchedule(value)).toBeNull()
    }
    settings.writeSetting(database.getDb(), 'backup.schedule', 'null')
    expect(settings.readBackupSchedule(database.getDb()).enabled).toBe(false)
  })
})

it('preserves a representative campaign, board UUIDs and private content through backup/restore', () => {
  const db = database.getDb()
  const fixture = seedRepresentativeCampaign(db)
  const board = db.prepare('SELECT * FROM boards WHERE id = ?').get(fixture.board)
  const backup = database.createBackup()
  db.prepare('DELETE FROM board_tiles').run()
  db.prepare('DELETE FROM entity_relations').run()
  db.prepare("UPDATE entities SET description = 'Changed' WHERE id = ?").run(fixture.npc)
  database.restoreBackup(backup, BASELINE_SCHEMA_VERSION)
  const restored = database.getDb()
  expect(restored.prepare('SELECT * FROM boards WHERE id = ?').get(fixture.board)).toEqual(board)
  expect(restored.prepare('SELECT COUNT(*) AS count FROM board_tiles').get()).toEqual({ count: 1 })
  expect(restored.prepare('SELECT description, visibility FROM entities WHERE id = ?').get(fixture.npc)).toEqual({ description: 'GM secret: knows the hidden route', visibility: 'gm_only' })
  expect(restored.pragma('foreign_key_check')).toEqual([])
})
