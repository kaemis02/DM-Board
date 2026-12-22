import { getDb } from '../../../../../utils/db'
import { saveFolder } from '../../../../../utils/dashboard'

export default defineEventHandler(async (event) => {
  const campaignId = Number(getRouterParam(event, 'id'))
  const db = getDb()
  return saveFolder(db, campaignId, await readBody(event), Number(getRouterParam(event, 'folderId')))
})
