import type Database from 'better-sqlite3'

/** Read a generic application setting. Secrets are deliberately not supported here. */
export function readSetting(db: Database.Database, key: string): string | null {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined
  return row?.value ?? null
}

export function readJsonSetting<T>(db: Database.Database, key: string, fallback: T): T {
  const value = readSetting(db, key)
  if (value === null) return fallback

  try {
    return JSON.parse(value) as T
  }
  catch {
    return fallback
  }
}

export function writeSetting(db: Database.Database, key: string, value: string): void {
  db.prepare(`
    INSERT INTO settings (key, value)
    VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET
      value = excluded.value,
      updated_at = CURRENT_TIMESTAMP
  `).run(key, value)
}

/** Campaign content/layout preferences never share the global settings namespace. */
export function readCampaignSetting(db: Database.Database, campaignId: number, key: string): string | null {
  const row = db.prepare('SELECT value FROM campaign_preferences WHERE campaign_id = ? AND key = ?').get(campaignId, key) as { value: string } | undefined
  return row?.value ?? null
}

export function writeCampaignSetting(db: Database.Database, campaignId: number, key: string, value: string): void {
  db.prepare(`INSERT INTO campaign_preferences (campaign_id, key, value) VALUES (?, ?, ?)
    ON CONFLICT(campaign_id, key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP`).run(campaignId, key, value)
}

export interface BackupSchedule {
  enabled: boolean
  frequencyHours: number
  retentionCount: number
}

export const defaultBackupSchedule: BackupSchedule = { enabled: false, frequencyHours: 24, retentionCount: 7 }

export function validateBackupSchedule(value: unknown): BackupSchedule | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const input = value as Record<string, unknown>
  if (typeof input.enabled !== 'boolean' || !Number.isInteger(input.frequencyHours) || !Number.isInteger(input.retentionCount)) return null
  const frequencyHours = input.frequencyHours as number
  const retentionCount = input.retentionCount as number
  if (frequencyHours < 1 || frequencyHours > 8760 || retentionCount < 1 || retentionCount > 100) return null
  return { enabled: input.enabled, frequencyHours, retentionCount }
}

export function readBackupSchedule(db: Database.Database): BackupSchedule {
  return validateBackupSchedule(readJsonSetting<unknown>(db, 'backup.schedule', null)) ?? { ...defaultBackupSchedule }
}
