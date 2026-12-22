import { getDb } from '../../../utils/db'
import { validateBackupSchedule, writeSetting } from '../../../utils/settings'

export default defineEventHandler(async (event) => {
  const schedule = validateBackupSchedule(await readBody(event))
  if (!schedule) throw createError({ statusCode: 400, message: 'Invalid backup schedule' })
  writeSetting(getDb(), 'backup.schedule', JSON.stringify(schedule))
  return schedule
})
