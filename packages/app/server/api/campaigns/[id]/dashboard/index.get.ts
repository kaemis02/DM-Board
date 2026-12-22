import { getDb } from '../../../../utils/db'
import { dashboardList } from '../../../../utils/dashboard'

export default defineEventHandler((event) => {
  const campaignId = Number(getRouterParam(event, 'id'))
  const db = getDb()
  return dashboardList(db, campaignId)
})
