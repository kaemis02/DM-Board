import { getDb } from '../../../../../../../utils/db'
import { saveTile } from '../../../../../../../utils/dashboard'

export default defineEventHandler(async (event) => {
  const campaignId = Number(getRouterParam(event, 'id'))
  const db = getDb()
  return saveTile(db, campaignId, Number(getRouterParam(event, 'boardId')), await readBody(event), Number(getRouterParam(event, 'tileId')))
})
