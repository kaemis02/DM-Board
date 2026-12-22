import { getDb } from '../../../../../utils/db'
import { deleteFolder } from '../../../../../utils/dashboard'

export default defineEventHandler((event) => {
  const campaignId = Number(getRouterParam(event, 'id'))
  const db = getDb()
  return deleteFolder(db, campaignId, Number(getRouterParam(event, 'folderId')))
})
