import { createError, getHeader, type H3Event } from 'h3'
import { PORTABLE_LIMITS } from './portable-schema'

export async function readPortableRequest(event: H3Event): Promise<Buffer> {
  const contentType = getHeader(event, 'content-type')?.split(';')[0]
  if (!['application/zip', 'application/octet-stream'].includes(contentType ?? '')) throw createError({ statusCode: 415, message: 'Send the .eboard file as a ZIP request body' })
  const length = Number(getHeader(event, 'content-length'))
  if (length > PORTABLE_LIMITS.archiveBytes) throw createError({ statusCode: 413, message: 'Portable archive limit is 128 MB' })
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of event.node.req) {
    const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    size += bytes.length
    if (size > PORTABLE_LIMITS.archiveBytes) throw createError({ statusCode: 413, message: 'Portable archive limit is 128 MB' })
    chunks.push(bytes)
  }
  return Buffer.concat(chunks)
}

/** Convert domain validation failures into handled HTTP errors at the API boundary. */
export async function portableApiOperation<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work()
  }
  catch (error) {
    const failure = error as { statusCode?: number, message?: string }
    if (failure.statusCode === 400) throw createError({ statusCode: 400, message: failure.message || 'Invalid portable package' })
    throw error
  }
}
