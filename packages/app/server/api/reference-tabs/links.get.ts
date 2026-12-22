import { getDb } from '../../utils/db'

/**
 * GET /api/reference-tabs/links?campaignId=X&entityId=Y
 * Returns all reference_tab_rows that have an entity_link column pointing to the given entity.
 */
export default defineEventHandler((event) => {
  const db = getDb()
  const q = getQuery(event)
  const campaignId = Number(q.campaignId)
  const entityId = String(q.entityId)

  if (!Number.isFinite(campaignId) || campaignId <= 0 || !entityId || entityId === 'undefined') {
    throw createError({ statusCode: 400, message: 'campaignId and entityId are required' })
  }

  const tabs = db.prepare(
    'SELECT id, name, columns FROM reference_tabs WHERE campaign_id = ? ORDER BY sort_order ASC, name ASC',
  ).all(campaignId) as Array<{ id: number, name: string, columns: string }>

  interface LinkResult {
    tabId: number
    tabName: string
    rowId: number
    columnName: string
    rowData: Record<string, string>
  }
  const results: LinkResult[] = []

  for (const tab of tabs) {
    let columns: Array<{ name: string, type: string } | string>
    try {
      columns = JSON.parse(tab.columns)
    }
    catch { continue }

    const entityLinkCols = columns
      .map(c => typeof c === 'string' ? { name: c, type: 'text' } : c)
      .filter(c => c.type === 'entity_link')
      .map(c => c.name)

    if (!entityLinkCols.length) continue

    const rows = db.prepare(
      'SELECT id, data FROM reference_tab_rows WHERE tab_id = ? ORDER BY sort_order ASC, id ASC',
    ).all(tab.id) as Array<{ id: number, data: string }>

    for (const row of rows) {
      let data: Record<string, string>
      try {
        data = JSON.parse(row.data)
      }
      catch { continue }

      for (const colName of entityLinkCols) {
        if (String(data[colName]) === entityId) {
          results.push({ tabId: tab.id, tabName: tab.name, rowId: row.id, columnName: colName, rowData: data })
          break
        }
      }
    }
  }

  return results
})
