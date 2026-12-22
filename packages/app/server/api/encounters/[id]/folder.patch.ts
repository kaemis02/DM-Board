import { getDb } from '../../../utils/db'
import { createApiError, ErrorCodes } from '../../../utils/errors'

interface Body {
  folder_id: number | null
}

export default defineEventHandler(async (event): Promise<{ id: number, folder_id: number | null }> => {
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isFinite(id)) {
    throw createApiError({ statusCode: 400, code: ErrorCodes.VALIDATION_FAILED, message: 'invalid id' })
  }
  const body = await readBody<Body>(event)
  if (!body || !Object.hasOwn(body, 'folder_id')) {
    throw createApiError({ statusCode: 400, code: ErrorCodes.VALIDATION_FAILED, message: 'folder_id required' })
  }
  const targetFolderId = body.folder_id ?? null

  const db = getDb()
  const encounter = db.prepare(
    'SELECT id, campaign_id FROM encounters WHERE id = ? AND deleted_at IS NULL',
  ).get(id) as { id: number, campaign_id: number } | undefined
  if (!encounter) {
    throw createApiError({ statusCode: 404, code: ErrorCodes.NOT_FOUND, message: 'encounter not found' })
  }

  if (targetFolderId !== null) {
    const folder = db.prepare(
      'SELECT id FROM entity_folders WHERE id = ? AND campaign_id = ? AND entity_type = ? AND deleted_at IS NULL',
    ).get(targetFolderId, encounter.campaign_id, 'encounter') as { id: number } | undefined
    if (!folder) {
      throw createApiError({ statusCode: 400, code: ErrorCodes.VALIDATION_FAILED, message: 'invalid folder_id' })
    }
  }

  db.prepare('UPDATE encounters SET folder_id = ? WHERE id = ?').run(targetFolderId, id)

  return { id, folder_id: targetFolderId }
})
