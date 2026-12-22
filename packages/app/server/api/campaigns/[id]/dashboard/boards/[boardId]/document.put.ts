import { getDb } from '../../../../../../utils/db'
import { saveBoardDocument } from '../../../../../../utils/dashboard'

export default defineEventHandler(async (event) => {
  return saveBoardDocument(getDb(), Number(getRouterParam(event, 'id')), Number(getRouterParam(event, 'boardId')), await readBody(event))
})
