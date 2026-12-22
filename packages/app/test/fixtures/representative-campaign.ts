import type Database from 'better-sqlite3'

/** Synthetic fixture; contains no user or production data. */
export function seedRepresentativeCampaign(db: Database.Database) {
  const campaign = Number(db.prepare("INSERT INTO campaigns (name, description) VALUES ('The Ashen Coast', 'Synthetic bilingual fixture: costa y ceniza')").run().lastInsertRowid)
  const insert = db.prepare('INSERT INTO entities (campaign_id, type_id, name, description, visibility, viewer_summary) VALUES (?, (SELECT id FROM entity_types WHERE name = ?), ?, ?, ?, ?)')
  const npc = Number(insert.run(campaign, 'NPC', 'Mara', 'GM secret: knows the hidden route', 'gm_only', 'Harbour guide').lastInsertRowid)
  const location = Number(insert.run(campaign, 'Location', 'Greyhaven', '# Port city', 'viewer', 'A coastal settlement').lastInsertRowid)
  const lore = Number(insert.run(campaign, 'Lore', 'The Bell', 'An ancient warning', 'gm_only', null).lastInsertRowid)
  db.prepare("INSERT INTO entity_relations (from_entity_id, to_entity_id, relation_type) VALUES (?, ?, 'currentlyAt')").run(npc, location)
  db.prepare("INSERT INTO entity_documents (entity_id, title, content, date) VALUES (?, 'Journal', '# The tide\nA clue in the harbour.', '2026-11-16')").run(lore)
  const session = Number(db.prepare("INSERT INTO sessions (campaign_id, title, summary) VALUES (?, 'Arrival', 'The party reaches the coast')").run(campaign).lastInsertRowid)
  db.prepare("INSERT INTO encounters (campaign_id, session_id, name) VALUES (?, ?, 'Dockside ambush')").run(campaign, session)
  db.prepare("INSERT INTO campaign_notes (campaign_id, content) VALUES (?, 'Prepare the tide chart')").run(campaign)
  db.prepare('INSERT INTO campaign_preferences (campaign_id, key, value) VALUES (?, ?, ?)').run(campaign, 'stats.layout', JSON.stringify({ widgets: ['weather', 'notes'] }))
  const board = Number(db.prepare("INSERT INTO boards (campaign_id, name) VALUES (?, 'Opening scene')").run(campaign).lastInsertRowid)
  db.prepare('INSERT INTO board_tiles (board_id, kind, data_json, x, y) VALUES (?, ?, ?, 120, 80)').run(board, 'markdown', JSON.stringify({ schemaVersion: 1, markdown: '# Greyhaven' }))
  return { campaign, npc, location, lore, session, board }
}
