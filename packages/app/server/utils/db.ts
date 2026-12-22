import Database from 'better-sqlite3'
import { basename, dirname, join } from 'path'
import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, copyFileSync, renameSync, rmSync } from 'fs'
import { getDatabasePath } from './paths'

const DB_PATH = getDatabasePath()
const DB_DIR = dirname(DB_PATH)
const BACKUP_DIR = join(DB_DIR, 'backups')

// Ensure directories exist
if (!existsSync(DB_DIR)) {
  mkdirSync(DB_DIR, { recursive: true })
}
if (!existsSync(BACKUP_DIR)) {
  mkdirSync(BACKUP_DIR, { recursive: true })
}

let db: Database.Database | null = null

export function getDb() {
  if (!db) {
    db = new Database(DB_PATH)
    db.pragma('journal_mode = WAL') // Write-Ahead Logging for better performance
    db.pragma('foreign_keys = ON') // Enable foreign keys
    // Wait instead of throwing SQLITE_BUSY when another process/connection holds
    // a write lock — the dev server spins up two DB connections and they can
    // race on migrations (see runMigrations' BEGIN IMMEDIATE).
    db.pragma('busy_timeout = 5000')
  }
  return db
}

export function closeDb() {
  if (db) {
    db.pragma('wal_checkpoint(TRUNCATE)')
    db.close()
    db = null
  }
}

/** VACUUM INTO produces a self-contained snapshot including committed WAL frames. */
export function createBackup(source = getDb(), kind: 'manual' | 'automatic' | 'migration' | 'safety' = 'manual') {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
  const directory = source.name === ':memory:' ? BACKUP_DIR : join(dirname(source.name), 'backups')
  mkdirSync(directory, { recursive: true })
  const backupPath = join(directory, `eboard-${kind}-${timestamp}-${randomUUID()}.db`)
  try {
    source.prepare('VACUUM INTO ?').run(backupPath)
    return backupPath
  }
  catch (error) {
    rmSync(backupPath, { force: true })
    throw error
  }
}

export function validateBackup(path: string): { valid: boolean, version?: number } {
  let candidate: Database.Database | undefined
  try {
    candidate = new Database(path, { readonly: true, fileMustExist: true })
    const integrity = candidate.pragma('integrity_check', { simple: true })
    const version = getCurrentVersion(candidate)
    candidate.prepare('SELECT id, name FROM campaigns LIMIT 1').get()
    candidate.prepare('SELECT id, name FROM entities LIMIT 1').get()
    const foreignKeys = candidate.pragma('foreign_key_check') as unknown[]
    return { valid: integrity === 'ok' && version > 0 && foreignKeys.length === 0, version }
  }
  catch {
    return { valid: false }
  }
  finally {
    candidate?.close()
  }
}

/** Only server-owned backup filenames can reach restore/download endpoints. */
export function backupFilePath(filename: string): string {
  if (basename(filename) !== filename || !/^(eboard-(manual|automatic|migration|safety)-|dm-hero-)[a-zA-Z0-9-]+\.db$/.test(filename)) {
    throw new Error('Invalid backup filename')
  }
  return join(BACKUP_DIR, filename)
}

/** Synchronous swap keeps requests in this single-process server from interleaving. */
export function restoreBackup(path: string, maximumVersion: number) {
  const validation = validateBackup(path)
  if (!validation.valid || validation.version! > maximumVersion) throw new Error('Invalid or unsupported backup database')
  const safetyBackup = createBackup(getDb(), 'safety')
  const staged = join(DB_DIR, `restore-${randomUUID()}.db`)
  copyFileSync(path, staged)
  try {
    closeDb()
    renameSync(staged, DB_PATH)
    const restored = getDb()
    restored.prepare('SELECT 1').get()
    return { restoredVersion: validation.version!, safetyBackup }
  }
  catch (error) {
    closeDb()
    copyFileSync(safetyBackup, DB_PATH)
    getDb()
    throw error
  }
  finally {
    rmSync(staged, { force: true })
  }
}

export function getCurrentVersion(database: Database.Database): number {
  try {
    const result = database
      .prepare('SELECT version FROM schema_version ORDER BY version DESC LIMIT 1')
      .get() as { version: number } | undefined
    return result?.version || 0
  }
  catch {
    // Table doesn't exist yet
    return 0
  }
}

export function setVersion(database: Database.Database, version: number) {
  database
    .prepare('INSERT INTO schema_version (version, applied_at) VALUES (?, ?)')
    .run(version, new Date().toISOString())
}
