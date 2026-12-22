import { getDb } from '../../../../../../../utils/db'
import { trashDashboardResource } from '../../../../../../../utils/dashboard'

export default defineEventHandler((event) => {
  const campaignId = Number(getRouterParam(event, 'id'))
  const db = getDb()
  return trashDashboardResource(db, campaignId, Number(getRouterParam(event, 'boardId')), Number(getRouterParam(event, 'tileId')))
})
