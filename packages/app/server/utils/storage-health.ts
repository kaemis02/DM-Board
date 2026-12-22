import { mkdir, open, rm, statfs } from 'node:fs/promises'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'

/** Probe actual write access; permission bits alone are unreliable on mounted volumes. */
export async function probeStorage(directory: string, minimumFreeBytes = 1024 * 1024) {
  await mkdir(directory, { recursive: true })
  const probe = join(directory, '.health-' + randomUUID())
  const file = await open(probe, 'wx')
  try {
    await file.writeFile('ok')
  }
  finally {
    await file.close()
    await rm(probe, { force: true })
  }
  const space = await statfs(directory)
  const availableBytes = space.bavail * space.bsize
  if (availableBytes < minimumFreeBytes) throw new Error('Insufficient storage')
  return { writable: true, availableBytes }
}
