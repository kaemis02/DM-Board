import { getDb } from '../../../../../utils/db'
import { getBoard } from '../../../../../utils/dashboard'

export default defineEventHandler((event) => {
  const campaignId = Number(getRouterParam(event, 'id'))
  const db = getDb()
  return getBoard(db, campaignId, Number(getRouterParam(event, 'boardId')))
})
