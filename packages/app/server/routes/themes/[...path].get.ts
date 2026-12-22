import { join, resolve, normalize } from 'node:path'
import { stat, readFile } from 'node:fs/promises'

const MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  avif: 'image/avif',
}

export default defineEventHandler(async (event) => {
  const path = getRouterParam(event, 'path') ?? ''

  // Reject traversal attempts
  if (path.includes('..') || path.includes('\0')) {
    throw createError({ statusCode: 400 })
  }

  const normalizedPath = normalize(path).replace(/\\/g, '/')

  // Determine where the themes directory is at runtime
  // In production: <process.cwd()>/../public/themes (relative to .output/server)
  // In dev: packages/app/public/themes
  const runtimeConfig = useRuntimeConfig()
  const isProduction = process.env.NODE_ENV === 'production'

  let themesDir: string
  if (isProduction) {
    // .output/server is cwd; .output/public is one level up
    themesDir = resolve(process.cwd(), '..', 'public', 'themes')
  }
  else {
    themesDir = resolve(process.cwd(), 'public', 'themes')
  }

  const fullPath = join(themesDir, normalizedPath)

  // Ensure we're still inside themesDir
  if (!resolve(fullPath).startsWith(resolve(themesDir))) {
    throw createError({ statusCode: 403 })
  }

  try {
    const fileStat = await stat(fullPath)
    if (!fileStat.isFile()) {
      throw createError({ statusCode: 404 })
    }

    const ext = fullPath.split('.').pop()?.toLowerCase() ?? ''
    const contentType = MIME[ext] ?? 'application/octet-stream'

    setHeader(event, 'Content-Type', contentType)
    setHeader(event, 'Content-Length', fileStat.size)
    setHeader(event, 'Cache-Control', 'public, max-age=31536000, immutable')
    setHeader(event, 'ETag', `"${fileStat.mtime.getTime()}-${fileStat.size}"`)

    const buf = await readFile(fullPath)
    return buf
  }
  catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
      throw createError({ statusCode: 404 })
    }
    throw err
  }
})
