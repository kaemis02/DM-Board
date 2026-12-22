import Database from 'better-sqlite3'
import { describe, expect, it } from 'vitest'
import { BASELINE_SCHEMA_VERSION, createBaselineSchema, migrations } from '../../server/utils/migrations'
import { moveToTrash, restoreFromTrash } from '../../server/utils/trash'

describe('clean database baseline', () => {
  it('creates a current schema without retired Groups or Game Table domains', () => {
    const db = new Database(':memory:')
    db.pragma('foreign_keys = ON')

    createBaselineSchema(db)

    const tables = new Set(
      (db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as Array<{ name: string }>).map(
        row => row.name,
      ),
    )
    const version = db.prepare('SELECT version FROM schema_version').get() as { version: number }

    expect(version.version).toBe(BASELINE_SCHEMA_VERSION)
    for (const table of ['campaigns', 'entities', 'map_fog', 'pinboard']) {
      expect(tables).toContain(table)
    }
    expect(tables).not.toContain('entity_groups')
    expect(tables).not.toContain('entity_group_members')
    expect(tables).not.toContain('game_tables')
    expect(tables).not.toContain('game_table_players')

    const pinboardColumns = db.prepare('PRAGMA table_info(pinboard)').all() as Array<{ name: string }>
    expect(pinboardColumns.map(column => column.name)).not.toContain('group_id')

    for (const table of [
      'campaigns',
      'entities',
      'campaign_maps',
      'entity_images',
      'entity_documents',
      'session_images',
      'session_audio',
      'assets',
      'boards',
      'board_tiles',
    ]) {
      const columns = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>
      expect(columns.map(column => column.name)).toContain('uuid')
    }

    const campaign = db
      .prepare("INSERT INTO campaigns (name) VALUES ('UUID campaign')")
      .run()
    const uuid = db.prepare('SELECT uuid FROM campaigns WHERE id = ?').get(campaign.lastInsertRowid) as {
      uuid: string | null
    }
    expect(uuid.uuid).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)

    const board = db
      .prepare('INSERT INTO boards (campaign_id, name) VALUES (?, ?)')
      .run(campaign.lastInsertRowid, 'Session board')
    const tile = db
      .prepare('INSERT INTO board_tiles (board_id, kind) VALUES (?, ?)')
      .run(board.lastInsertRowid, 'note')
    const tileUuid = db.prepare('SELECT uuid FROM board_tiles WHERE id = ?').get(tile.lastInsertRowid) as {
      uuid: string
    }
    expect(tileUuid.uuid).toMatch(/^[0-9a-f-]{36}$/)

    const visibility = db.prepare('SELECT visibility, viewer_summary FROM boards WHERE id = ?').get(board.lastInsertRowid) as {
      visibility: string
      viewer_summary: string | null
    }
    expect(visibility).toEqual({ visibility: 'gm_only', viewer_summary: null })

    moveToTrash(db, 'tile', Number(tile.lastInsertRowid))
    moveToTrash(db, 'board', Number(board.lastInsertRowid))
    expect(db.prepare('SELECT deleted_at FROM boards WHERE id = ?').get(board.lastInsertRowid)).toEqual({ deleted_at: expect.any(String) })
    expect(db.prepare('SELECT deleted_at FROM board_tiles WHERE id = ?').get(tile.lastInsertRowid)).toEqual({ deleted_at: expect.any(String) })
    restoreFromTrash(db, 'board', Number(board.lastInsertRowid))
    expect(db.prepare('SELECT deleted_at FROM boards WHERE id = ?').get(board.lastInsertRowid)).toEqual({ deleted_at: null })
    expect(db.prepare('SELECT deleted_at FROM board_tiles WHERE id = ?').get(tile.lastInsertRowid)).toEqual({ deleted_at: expect.any(String) })
    restoreFromTrash(db, 'tile', Number(tile.lastInsertRowid))

    db.close()
  })

  it('upgrades an existing version 66 database without changing its numeric keys', () => {
    const db = new Database(':memory:')
    db.pragma('foreign_keys = ON')

    for (const migration of migrations.filter(migration => migration.version <= 66)) {
      migration.up(db)
      db.prepare('INSERT INTO schema_version (version, applied_at) VALUES (?, ?)').run(migration.version, 'now')
    }

    const campaign = db.prepare("INSERT INTO campaigns (name) VALUES ('Legacy campaign')").run()
    const legacyEntity = db.prepare("INSERT INTO entities (campaign_id, type_id, name) VALUES (?, (SELECT id FROM entity_types WHERE name = 'NPC'), 'Legacy sentinel')").run(campaign.lastInsertRowid)
    migrations.find(migration => migration.version === 67)!.up(db)
    migrations.find(migration => migration.version === 68)!.up(db)

    const migrated = db.prepare('SELECT id, uuid FROM campaigns WHERE id = ?').get(campaign.lastInsertRowid) as {
      id: number
      uuid: string
    }
    const entity = db.prepare('SELECT id, uuid FROM entities WHERE id = ?').get(legacyEntity.lastInsertRowid) as { id: number, uuid: string }
    expect(entity.id).toBe(Number(legacyEntity.lastInsertRowid))
    expect(entity.uuid).toMatch(/^[0-9a-f-]{36}$/)
    expect(db.prepare("SELECT rowid FROM entities_fts WHERE entities_fts MATCH 'sentinel'").get()).toEqual({ rowid: entity.id })
    expect(migrated.id).toBe(Number(campaign.lastInsertRowid))
    expect(migrated.uuid).toMatch(/^[0-9a-f-]{36}$/)
    expect(
      db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'boards'").get(),
    ).toBeTruthy()

    db.close()
  })
})

describe('UUID and external-content FTS compatibility', () => {
  it('indexes inserts, edits and deletes while UUID triggers run', () => {
    const db = new Database(':memory:')
    createBaselineSchema(db)
    db.prepare("INSERT INTO campaigns (name) VALUES ('Search')").run()
    const result = db.prepare("INSERT INTO entities (campaign_id, type_id, name) VALUES (1, (SELECT id FROM entity_types WHERE name = 'NPC'), 'Alaric')").run()
    expect(db.prepare("SELECT rowid FROM entities_fts WHERE entities_fts MATCH 'Alaric'").get()).toEqual({ rowid: Number(result.lastInsertRowid) })
    db.prepare("UPDATE entities SET name = 'Morgana' WHERE id = ?").run(result.lastInsertRowid)
    expect(db.prepare("SELECT rowid FROM entities_fts WHERE entities_fts MATCH 'Alaric'").get()).toBeUndefined()
    expect(db.prepare("SELECT rowid FROM entities_fts WHERE entities_fts MATCH 'Morgana'").get()).toBeTruthy()
    db.prepare('DELETE FROM entities WHERE id = ?').run(result.lastInsertRowid)
    expect(db.prepare("SELECT rowid FROM entities_fts WHERE entities_fts MATCH 'Morgana'").get()).toBeUndefined()
    db.exec("INSERT INTO entities_fts(entities_fts, rank) VALUES ('integrity-check', 1)")
    db.close()
  })
})

it('upgrades version 73 boards without losing content', () => {
  const db = new Database(':memory:')
  db.pragma('foreign_keys = ON')
  for (const migration of migrations.filter(m => m.version <= 73)) migration.up(db)
  const campaign = db.prepare("INSERT INTO campaigns (name) VALUES ('Existing')").run()
  const board = db.prepare("INSERT INTO boards (campaign_id, name) VALUES (?, 'Board')").run(campaign.lastInsertRowid)
  db.prepare("INSERT INTO board_tiles (board_id, kind, data_json) VALUES (?, 'markdown', ?)").run(board.lastInsertRowid, '{"version":1,"markdown":"secret"}')
  migrations.find(m => m.version === 74)!.up(db)
  expect(db.prepare('SELECT name, folder_id, archived_at FROM boards WHERE id = ?').get(board.lastInsertRowid)).toEqual({ name: 'Board', folder_id: null, archived_at: null })
  expect(db.prepare('SELECT data_json, locked, schema_version FROM board_tiles WHERE board_id = ?').get(board.lastInsertRowid)).toEqual({ data_json: '{"version":1,"markdown":"secret"}', locked: 0, schema_version: 1 })
  const folder = db.prepare("INSERT INTO board_folders (campaign_id, name) VALUES (?, 'Folder')").run(campaign.lastInsertRowid)
  expect(db.prepare('SELECT uuid FROM board_folders WHERE id = ?').get(folder.lastInsertRowid)).toEqual({ uuid: expect.stringMatching(/^[0-9a-f-]{36}$/) })
  expect(db.pragma('foreign_key_check')).toEqual([])
  db.close()
})
