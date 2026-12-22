import { getDb } from '../../../../../../utils/db'
import { duplicateBoard } from '../../../../../../utils/dashboard'

export default defineEventHandler((event) => {
  const campaignId = Number(getRouterParam(event, 'id'))
  const db = getDb()
  return duplicateBoard(db, campaignId, Number(getRouterParam(event, 'boardId')))
})
