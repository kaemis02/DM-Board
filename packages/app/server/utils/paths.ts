import { join } from 'path'

/**
 * Paths for the web/Docker deployment. Environment variables may override:
 * - DATABASE_PATH: Full path to SQLite database file
 * - UPLOAD_PATH: Full path to uploads directory
 */

/**
 * Get the path to the SQLite database file
 * @returns Absolute or relative path to dm-hero.db
 */
export function getDatabasePath(): string {
  return process.env.DATABASE_PATH || join(process.cwd(), 'data', 'dm-hero.db')
}

/**
 * Get the path to the uploads directory
 * @returns Absolute or relative path to uploads folder
 */
export function getUploadPath(): string {
  return process.env.UPLOAD_PATH || join(process.cwd(), 'uploads')
}
