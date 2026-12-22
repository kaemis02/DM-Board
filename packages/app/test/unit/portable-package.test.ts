import Database from 'better-sqlite3'
import JSZip from 'jszip'
import sharp from 'sharp'
import { mkdtemp, readdir, readFile, rm, writeFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createBaselineSchema, migrations } from '../../server/utils/migrations'
import { storeAsset, thumbnailKey } from '../../server/utils/assets'
import { createPortablePackage } from '../../server/utils/portable-package'
import { importPortablePackage } from '../../server/utils/portable-import'
import { seedRepresentativeCampaign } from '../fixtures/representative-campaign'

let directory: string
let source: Database.Database
let target: Database.Database
beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'eboard-portable-'))
  vi.stubEnv('UPLOAD_PATH', join(directory, 'source'))
  source = new Database(':memory:')
  target = new Database(':memory:')
  for (const db of [source, target]) {
    db.pragma('foreign_keys = ON')
    createBaselineSchema(db)
  }
})
afterEach(async () => {
  source.close()
  target.close()
  vi.unstubAllEnvs()
  await rm(directory, { recursive: true, force: true })
})
async function fixturePackage() {
  const fixture = seedRepresentativeCampaign(source)
  const bytes = await sharp({ create: { width: 64, height: 32, channels: 3, background: '#345' } }).png().toBuffer()
  const asset = await storeAsset(source, { campaignId: fixture.campaign, filename: 'map.png', mimeType: 'image/png', data: bytes })
  const folder = source.prepare("INSERT INTO board_folders (campaign_id, name) VALUES (?, 'Places')").run(fixture.campaign)
  source.prepare('UPDATE boards SET background_asset_id = ?, folder_id = ? WHERE id = ?').run(asset.id, folder.lastInsertRowid, fixture.board)
  source.prepare('UPDATE board_tiles SET data_json = ? WHERE board_id = ?').run(JSON.stringify({ schemaVersion: 1, entityId: fixture.npc, assetId: asset.id, markdown: `{{npc:${fixture.npc}}}` }), fixture.board)
  source.prepare('UPDATE entities SET image_url = ? WHERE id = ?').run(asset.storage_key, fixture.npc)
  source.prepare("INSERT INTO settings (key, value) VALUES ('integration.token', 'SYSTEM_SECRET')").run()
  source.prepare("INSERT INTO campaign_preferences (campaign_id, key, value) VALUES (?, 'dashboard.credentials', '{\"token\":\"CAMPAIGN_SECRET\"}')").run(fixture.campaign)
  source.prepare("INSERT INTO campaigns (name, description) VALUES ('Other campaign', 'OTHER_CAMPAIGN_SECRET')").run()
  const pdf = await storeAsset(source, { campaignId: fixture.campaign, filename: 'clue.pdf', mimeType: 'application/pdf', data: Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\n%%EOF') })
  source.prepare("INSERT INTO entity_documents (entity_id, title, content, date, file_path, file_type) VALUES (?, 'Clue PDF', '', '2026-11-16', ?, 'pdf')").run(fixture.lore, pdf.storage_key)
  const map = Number(source.prepare("INSERT INTO campaign_maps (campaign_id, name, image_url) VALUES (?, 'Harbor map', ?)").run(fixture.campaign, asset.storage_key).lastInsertRowid)
  source.prepare('INSERT INTO map_fog (map_id, fog) VALUES (?, ?)').run(map, JSON.stringify({ polygons: [] }))
  source.prepare('INSERT INTO map_markers (map_id, entity_id, x, y) VALUES (?, ?, 20, 40)').run(map, fixture.npc)
  const zone = Number(source.prepare("INSERT INTO climate_zones (campaign_id, name) VALUES (?, 'Coast')").run(fixture.campaign).lastInsertRowid)
  source.prepare('UPDATE campaigns SET active_climate_zone_id = ? WHERE id = ?').run(zone, fixture.campaign)
  const tag = Number(source.prepare("INSERT INTO tags (name) VALUES ('Harbor')").run().lastInsertRowid)
  source.prepare('INSERT INTO entity_tags (entity_id, tag_id) VALUES (?, ?)').run(fixture.npc, tag)
  const template = Number(source.prepare("INSERT INTO stat_templates (name) VALUES ('Generic health')").run().lastInsertRowid)
  const group = Number(source.prepare("INSERT INTO stat_template_groups (template_id, name) VALUES (?, 'Core')").run(template).lastInsertRowid)
  source.prepare("INSERT INTO stat_template_fields (group_id, name, label, field_type) VALUES (?, 'hp', 'HP', 'number')").run(group)
  source.prepare('INSERT INTO entity_stats (entity_id, template_id, values_json) VALUES (?, ?, ?)').run(fixture.npc, template, JSON.stringify({ hp: 12 }))
  source.prepare("UPDATE board_tiles SET deleted_at = '2026-11-16T12:00:00Z' WHERE board_id = ?").run(fixture.board)
  return { fixture, asset, bytes, archive: await createPortablePackage(source, fixture.campaign) }
}
async function destination() {
  vi.stubEnv('UPLOAD_PATH', join(directory, 'target'))
  await mkdir(join(directory, 'target'), { recursive: true })
}
async function mutate(archive: Buffer, change: (data: { tables: Record<string, Array<{ key: string, values: Record<string, unknown> }>> }) => void) {
  const zip = await JSZip.loadAsync(archive)
  const data = JSON.parse(await zip.file('data/campaign.json')!.async('string'))
  change(data)
  zip.file('data/campaign.json', JSON.stringify(data))
  return zip.generateAsync({ type: 'nodebuffer' })
}

describe('portable campaign roundtrip', () => {
  it('exports from a migrated schema newer than the portable baseline', async () => {
    const { fixture, archive } = await fixturePackage()
    // Simulate a live installation after additive migrations. Older code
    // incorrectly rejected this because it required exactly schema 77.
    source.prepare("INSERT INTO schema_version (version, applied_at) VALUES (88, 'now')").run()
    const migratedArchive = await createPortablePackage(source, fixture.campaign)
    const zip = await JSZip.loadAsync(migratedArchive)
    const manifest = JSON.parse(await zip.file('manifest.json')!.async('string'))
    expect(manifest.schemaVersion).toBe(88)
    expect(await zip.file('data/campaign.json')!.async('string')).toContain('Mara')
    expect(archive.length).toBeGreaterThan(0)
  })

  it('preserves UUIDs, visibility, files and references in a populated destination', async () => {
    const { fixture, asset, bytes, archive } = await fixturePackage()
    const zip = await JSZip.loadAsync(archive)
    const logical = await zip.file('data/campaign.json')!.async('string')
    for (const secret of ['SYSTEM_SECRET', 'CAMPAIGN_SECRET', 'OTHER_CAMPAIGN_SECRET']) expect(logical).not.toContain(secret)
    expect(logical).toContain('GM secret: knows the hidden route')
    seedRepresentativeCampaign(target)
    await destination()
    const result = await importPortablePackage(target, archive)
    expect(result.campaignId).toBe(2)
    expect(target.prepare('SELECT uuid FROM campaigns WHERE id = ?').get(result.campaignId)).toEqual(source.prepare('SELECT uuid FROM campaigns WHERE id = ?').get(fixture.campaign))
    const npc = target.prepare('SELECT id, visibility FROM entities WHERE campaign_id = ? AND name = ?').get(result.campaignId, 'Mara') as { id: number, visibility: string }
    expect(npc.id).not.toBe(fixture.npc)
    expect(npc.visibility).toBe('gm_only')
    const board = target.prepare('SELECT id, background_asset_id FROM boards WHERE campaign_id = ?').get(result.campaignId) as { id: number, background_asset_id: number }
    const tile = target.prepare('SELECT data_json FROM board_tiles WHERE board_id = ?').get(board.id) as { data_json: string }
    expect(JSON.parse(tile.data_json)).toMatchObject({ entityId: npc.id, assetId: board.background_asset_id, markdown: `{{npc:${npc.id}}}` })
    expect(await readFile(join(directory, 'target', asset.storage_key))).toEqual(bytes)
    expect((await readFile(join(directory, 'target', thumbnailKey(asset.storage_key)))).length).toBeGreaterThan(0)
    expect(target.pragma('foreign_key_check')).toEqual([])
    expect(target.prepare('SELECT uuid FROM entities WHERE id = ?').get(npc.id)).toEqual(source.prepare('SELECT uuid FROM entities WHERE id = ?').get(fixture.npc))
    expect(target.prepare('SELECT f.name FROM boards b JOIN board_folders f ON f.id = b.folder_id WHERE b.id = ?').get(board.id)).toEqual({ name: 'Places' })
    expect(target.prepare('SELECT deleted_at FROM board_tiles WHERE board_id = ?').get(board.id)).toEqual({ deleted_at: '2026-11-16T12:00:00Z' })
    expect(target.prepare('SELECT COUNT(*) AS count FROM map_fog f JOIN campaign_maps m ON m.id = f.map_id WHERE m.campaign_id = ?').get(result.campaignId)).toEqual({ count: 1 })
    expect(target.prepare('SELECT active_climate_zone_id FROM campaigns WHERE id = ?').get(result.campaignId)).toEqual({ active_climate_zone_id: expect.any(Number) })
    expect(target.prepare('SELECT COUNT(*) AS count FROM settings').get()).toEqual({ count: 0 })
    expect(target.prepare('SELECT COUNT(*) AS count FROM encounters WHERE campaign_id = ?').get(result.campaignId)).toEqual({ count: 1 })
    await expect(importPortablePackage(target, archive)).rejects.toThrow('already exists')
  })
  it('rejects missing references and corrupted hashes before committing rows or files', async () => {
    const { archive, asset } = await fixturePackage()
    await destination()
    await expect(importPortablePackage(target, await mutate(archive, (data) => {
      data.tables.entities = []
    }))).rejects.toThrow(/reference|foreign key/i)
    const zip = await JSZip.loadAsync(archive)
    zip.file(`uploads/${asset.storage_key}`, Buffer.from('corrupt'))
    await expect(importPortablePackage(target, await zip.generateAsync({ type: 'nodebuffer' }))).rejects.toThrow('checksum')
    expect(target.prepare('SELECT COUNT(*) AS count FROM campaigns').get()).toEqual({ count: 0 })
    expect(await readdir(join(directory, 'target'))).toEqual([])
  })
  it('rolls back rows and newly created files when SQLite rejects a constraint', async () => {
    const { archive, asset, bytes } = await fixturePackage()
    await destination()
    await writeFile(join(directory, 'target', 'keep.txt'), 'preexisting')
    await writeFile(join(directory, 'target', asset.storage_key), bytes)
    const invalid = await mutate(archive, (data) => {
      data.tables.boards![0]!.values.visibility = 'invalid'
    })
    await expect(importPortablePackage(target, invalid)).rejects.toThrow()
    expect(target.prepare('SELECT COUNT(*) AS count FROM campaigns').get()).toEqual({ count: 0 })
    expect(await readdir(join(directory, 'target'))).toEqual(expect.arrayContaining(['keep.txt', 'thumbnails', asset.storage_key]))
    expect(await readFile(join(directory, 'target', asset.storage_key))).toEqual(bytes)
    expect(await readdir(join(directory, 'target', 'thumbnails'))).toEqual([])
  })
  it('rejects settings injection, traversal and conflicting existing files', async () => {
    const { archive, asset } = await fixturePackage()
    await destination()
    await expect(importPortablePackage(target, await mutate(archive, (data) => {
      data.tables.settings = []
    }))).rejects.toThrow('table')
    const zip = await JSZip.loadAsync(archive)
    zip.file('../escape.txt', 'unsafe', { createFolders: false })
    await expect(importPortablePackage(target, await zip.generateAsync({ type: 'nodebuffer' }))).rejects.toThrow('Unsafe')
    await writeFile(join(directory, 'target', asset.storage_key), 'preexisting conflict')
    await expect(importPortablePackage(target, archive)).rejects.toThrow('conflicts')
    expect(await readFile(join(directory, 'target', asset.storage_key), 'utf8')).toBe('preexisting conflict')
    expect(target.prepare('SELECT COUNT(*) AS count FROM campaigns').get()).toEqual({ count: 0 })
  })
})

it('normalizes a legacy schema without exporting retired Group pins', async () => {
  source.close()
  source = new Database(':memory:')
  source.pragma('foreign_keys = ON')
  for (const migration of migrations) {
    migration.up(source)
    source.prepare('INSERT INTO schema_version (version, applied_at) VALUES (?, ?)').run(migration.version, 'now')
  }
  const fixture = seedRepresentativeCampaign(source)
  const group = source.prepare("INSERT INTO entity_groups (campaign_id, name) VALUES (?, 'Legacy group')").run(fixture.campaign)
  source.prepare('INSERT INTO pinboard (campaign_id, group_id) VALUES (?, ?)').run(fixture.campaign, group.lastInsertRowid)
  const archive = await createPortablePackage(source, fixture.campaign)
  await destination()
  const imported = await importPortablePackage(target, archive)
  expect(imported.campaignId).toBeGreaterThan(0)
  expect(target.prepare('SELECT COUNT(*) AS count FROM pinboard').get()).toEqual({ count: 0 })
})

it('rejects duplicate ZIP names and symlinks', async () => {
  const { archive } = await fixturePackage()
  await destination()
  const zip = await JSZip.loadAsync(archive)
  zip.file('manifest.copy', '{}', { createFolders: false })
  const duplicate = await zip.generateAsync({ type: 'nodebuffer' })
  let offset = duplicate.indexOf('manifest.copy')
  while (offset !== -1) {
    duplicate.write('manifest.json', offset)
    offset = duplicate.indexOf('manifest.copy', offset + 13)
  }
  await expect(importPortablePackage(target, duplicate)).rejects.toThrow('duplicate')
  const symlink = await JSZip.loadAsync(archive)
  symlink.file('uploads/link.png', 'target', { unixPermissions: 0o120777, createFolders: false })
  await expect(importPortablePackage(target, await symlink.generateAsync({ type: 'nodebuffer', platform: 'UNIX' }))).rejects.toThrow('Unsafe')
})

it('imports schema 73 portable packages with the board workspace defaults', async () => {
  const { archive } = await fixturePackage()
  const zip = await JSZip.loadAsync(archive)
  const manifest = JSON.parse(await zip.file('manifest.json')!.async('string'))
  const data = JSON.parse(await zip.file('data/campaign.json')!.async('string'))
  manifest.schemaVersion = 73
  delete data.tables.board_folders
  for (const board of data.tables.boards) for (const key of ['folder_id', 'board_type', 'display_order', 'archived_at', 'settings_json']) Reflect.deleteProperty(board.values, key)
  for (const tile of data.tables.board_tiles) for (const key of ['locked', 'schema_version']) Reflect.deleteProperty(tile.values, key)
  zip.file('manifest.json', JSON.stringify(manifest))
  zip.file('data/campaign.json', JSON.stringify(data))
  await destination()
  const result = await importPortablePackage(target, await zip.generateAsync({ type: 'nodebuffer' }))
  expect(target.prepare('SELECT folder_id, archived_at FROM boards WHERE campaign_id = ?').get(result.campaignId)).toEqual({ folder_id: null, archived_at: null })
  expect(target.prepare('SELECT locked, schema_version FROM board_tiles').get()).toEqual({ locked: 0, schema_version: 1 })
})
