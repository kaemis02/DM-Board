import { getDb } from '../../../utils/db'
import { readBackupSchedule } from '../../../utils/settings'

export default defineEventHandler(() => readBackupSchedule(getDb()))
