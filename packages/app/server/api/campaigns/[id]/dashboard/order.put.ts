import { getDb } from '../../../../utils/db'
import { reorderDashboard } from '../../../../utils/dashboard'

export default defineEventHandler(async (event) => {
  return reorderDashboard(getDb(), Number(getRouterParam(event, 'id')), await readBody(event))
})
