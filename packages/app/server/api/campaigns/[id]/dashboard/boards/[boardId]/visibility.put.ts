import { getDb } from '../../../../../../utils/db'
import { setTileViewerPolicy } from '../../../../../../utils/dashboard'

export default defineEventHandler(async (event) => {
  return setTileViewerPolicy(getDb(), Number(getRouterParam(event, 'id')), Number(getRouterParam(event, 'boardId')), await readBody(event))
})
