import Database from 'better-sqlite3'
import sharp from 'sharp'
import { mkdtemp, readFile, writeFile, rm, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createBaselineSchema } from '../../server/utils/migrations'
import { assetPath, inspectAssetStorage, storeAsset, thumbnailKey } from '../../server/utils/assets'

let directory: string
let db: Database.Database
beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'eboard-assets-'))
  vi.stubEnv('UPLOAD_PATH', directory)
  db = new Database(':memory:')
  db.pragma('foreign_keys = ON')
  createBaselineSchema(db)
  db.prepare("INSERT INTO campaigns (name) VALUES ('One'), ('Two')").run()
})
afterEach(async () => {
  db.close()
  vi.unstubAllEnvs()
  await rm(directory, { recursive: true, force: true })
})
const png = () => sharp({ create: { width: 640, height: 480, channels: 3, background: '#246' } }).png().toBuffer()

describe('asset storage', () => {
  it('validates images, creates bounded thumbnails and deduplicates only within a campaign', async () => {
    const data = await png()
    const input = { campaignId: 1, filename: 'portrait.png', mimeType: 'image/png', data }
    const first = await storeAsset(db, input)
    const duplicate = await storeAsset(db, input)
    const other = await storeAsset(db, { ...input, campaignId: 2 })
    expect(duplicate.id).toBe(first.id)
    expect(duplicate.deduplicated).toBe(true)
    expect(other.id).not.toBe(first.id)
    expect(await readFile(assetPath(first.storage_key))).toEqual(data)
    const preview = await sharp(await readFile(assetPath(thumbnailKey(first.storage_key)))).metadata()
    expect(preview.width).toBe(320)
    expect(preview.height).toBe(240)
    // A missing physical file is repaired by a repeated upload.
    await rm(assetPath(first.storage_key))
    await storeAsset(db, input)
    expect(await readFile(assetPath(first.storage_key))).toEqual(data)
  })

  it('rejects forged extensions, MIME, empty and oversized content without persisting', async () => {
    for (const input of [
      { filename: 'fake.png', mimeType: 'image/png', data: Buffer.from('not an image') },
      { filename: 'wrong.jpg', mimeType: 'image/jpeg', data: await png() },
      { filename: 'script.svg', mimeType: 'image/svg+xml', data: Buffer.from('<svg/>') },
      { filename: 'fake.pdf', mimeType: 'application/pdf', data: Buffer.from('<html>') },
      { filename: 'empty.png', mimeType: 'image/png', data: Buffer.alloc(0) },
      { filename: 'large.pdf', mimeType: 'application/pdf', data: Buffer.alloc(50 * 1024 * 1024 + 1) },
    ]) await expect(storeAsset(db, input)).rejects.toThrow()
    expect(db.prepare('SELECT COUNT(*) AS count FROM assets').get()).toEqual({ count: 0 })
  })

  it('keeps trash and legacy references protected and reports actual orphans and missing files', async () => {
    const asset = await storeAsset(db, { campaignId: 1, filename: 'image.png', mimeType: 'image/png', data: await png() })
    db.prepare('UPDATE assets SET deleted_at = CURRENT_TIMESTAMP WHERE id = ?').run(asset.id)
    await writeFile(join(directory, 'legacy.png'), 'legacy')
    db.prepare("INSERT INTO entities (campaign_id, type_id, name, image_url) VALUES (1, (SELECT id FROM entity_types WHERE name = 'NPC'), 'Legacy', 'legacy.png')").run()
    await writeFile(join(directory, 'embedded.png'), 'legacy embedded image')
    db.prepare('INSERT INTO entity_documents (entity_id, title, content, date) VALUES ((SELECT id FROM entities LIMIT 1), ?, ?, ?)').run('Legacy notes', '![Map](/uploads/embedded.png)', '2026-11-16')
    await mkdir(join(directory, 'nested'))
    await writeFile(join(directory, 'nested', 'unused.png'), 'orphan')
    await rm(assetPath(asset.storage_key))
    const inventory = await inspectAssetStorage(db)
    expect(inventory.orphaned).toEqual(['nested/unused.png'])
    expect(inventory.missing).toContain(asset.storage_key)
  })

  it('blocks paths outside uploads and cleans files after failed database insertion', async () => {
    for (const key of ['../private', 'C:/private', '..\\private', '']) expect(() => assetPath(key)).toThrow()
    await expect(storeAsset(db, { campaignId: 999, filename: 'test.png', mimeType: 'image/png', data: await png() })).rejects.toThrow()
    expect((await inspectAssetStorage(db)).orphaned).toEqual([])
  })
})

it('serializes concurrent uploads so deduplication cannot race', async () => {
  const input = { campaignId: 1, filename: 'same.png', mimeType: 'image/png', data: await png() }
  const results = await Promise.all(Array.from({ length: 4 }, () => storeAsset(db, input)))
  expect(new Set(results.map(result => result.id)).size).toBe(1)
  expect(db.prepare('SELECT COUNT(*) AS count FROM assets').get()).toEqual({ count: 1 })
})
