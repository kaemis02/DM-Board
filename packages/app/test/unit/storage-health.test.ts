import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { expect, it } from 'vitest'
import { probeStorage } from '../../server/utils/storage-health'

it('checks real write access and available space without leaving probe files', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'eboard-health-'))
  try {
    expect(await probeStorage(directory)).toMatchObject({ writable: true, availableBytes: expect.any(Number) })
    expect(await readdir(directory)).toEqual([])
    await expect(probeStorage(directory, Number.MAX_SAFE_INTEGER)).rejects.toThrow('Insufficient storage')
    expect(await readdir(directory)).toEqual([])
    const file = join(directory, 'file')
    await writeFile(file, 'occupied')
    await expect(probeStorage(file)).rejects.toThrow()
  }
  finally {
    await rm(directory, { recursive: true, force: true })
  }
})
