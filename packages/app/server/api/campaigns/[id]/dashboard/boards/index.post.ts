import { getDb } from '../../../../../utils/db'
import { createBoard } from '../../../../../utils/dashboard'

export default defineEventHandler(async (event) => {
  const campaignId = Number(getRouterParam(event, 'id'))
  const db = getDb()
  return createBoard(db, campaignId, await readBody(event))
})
