import { getDb } from '../../../../../../../../utils/db'
import { restoreDashboardResource } from '../../../../../../../../utils/dashboard'

export default defineEventHandler((event) => {
  const campaignId = Number(getRouterParam(event, 'id'))
  const db = getDb()
  return restoreDashboardResource(db, campaignId, Number(getRouterParam(event, 'boardId')), Number(getRouterParam(event, 'tileId')))
})
