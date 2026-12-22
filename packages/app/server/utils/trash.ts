import type Database from 'better-sqlite3'

export const recoverableResourceTypes = ['campaign', 'entity', 'map', 'asset', 'board', 'tile'] as const
export type RecoverableResourceType = (typeof recoverableResourceTypes)[number]

const resources: Record<RecoverableResourceType, { table: string, campaignColumn?: string }> = {
  campaign: { table: 'campaigns' },
  entity: { table: 'entities', campaignColumn: 'campaign_id' },
  map: { table: 'campaign_maps', campaignColumn: 'campaign_id' },
  asset: { table: 'assets', campaignColumn: 'campaign_id' },
  board: { table: 'boards', campaignColumn: 'campaign_id' },
  tile: { table: 'board_tiles' },
}

function resourceFor(type: string) {
  const resource = resources[type as RecoverableResourceType]
  if (!resource) throw createError({ statusCode: 400, message: 'Unsupported recoverable resource type' })
  return resource
}

export function moveToTrash(db: Database.Database, type: RecoverableResourceType, id: number) {
  const resource = resourceFor(type)
  const result = db
    .prepare(`UPDATE ${resource.table} SET deleted_at = CURRENT_TIMESTAMP WHERE id = ? AND deleted_at IS NULL`)
    .run(id)

  if (result.changes === 0) throw createError({ statusCode: 404, message: 'Recoverable resource not found' })
}

export function restoreFromTrash(db: Database.Database, type: RecoverableResourceType, id: number) {
  const resource = resourceFor(type)
  const result = db.prepare(`UPDATE ${resource.table} SET deleted_at = NULL WHERE id = ? AND deleted_at IS NOT NULL`).run(id)

  if (result.changes === 0) throw createError({ statusCode: 404, message: 'Trashed resource not found' })
}
