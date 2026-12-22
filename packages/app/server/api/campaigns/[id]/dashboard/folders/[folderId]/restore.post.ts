import { getDb } from '../../../../../../utils/db'
import { restoreFolder } from '../../../../../../utils/dashboard'

export default defineEventHandler((event) => {
  return restoreFolder(getDb(), Number(getRouterParam(event, 'id')), Number(getRouterParam(event, 'folderId')))
})
