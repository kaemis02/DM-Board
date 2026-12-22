import { getDb } from '../../utils/db'
import { importPortablePackage } from '../../utils/portable-import'
import { readPortableRequest, portableApiOperation } from '../../utils/portable-request'

export default defineEventHandler(event => portableApiOperation(async () => {
  const bytes = await readPortableRequest(event)
  const result = await importPortablePackage(getDb(), bytes)
  return { success: true, ...result }
}))
