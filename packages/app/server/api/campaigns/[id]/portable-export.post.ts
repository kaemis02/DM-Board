import { portableApiOperation } from '../../../utils/portable-request'
import { getDb } from '../../../utils/db'
import { createPortablePackage } from '../../../utils/portable-package'

export default defineEventHandler(event => portableApiOperation(async () => {
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isSafeInteger(id) || id < 1) throw createError({ statusCode: 400, message: 'Invalid campaign ID' })
  const bytes = await createPortablePackage(getDb(), id)
  setHeader(event, 'Content-Type', 'application/zip')
  setHeader(event, 'Content-Disposition', 'attachment; filename="campaign-' + id + '.eboard"')
  setHeader(event, 'Cache-Control', 'no-store')
  return bytes
}))
