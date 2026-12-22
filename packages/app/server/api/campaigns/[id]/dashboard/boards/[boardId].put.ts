import { getDb } from '../../../../../utils/db'
import { updateBoard } from '../../../../../utils/dashboard'

export default defineEventHandler(async (event) => {
  const campaignId = Number(getRouterParam(event, 'id'))
  const db = getDb()
  return updateBoard(db, campaignId, Number(getRouterParam(event, 'boardId')), await readBody(event))
})
