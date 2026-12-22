import type { IncomingMessage } from 'node:http'
import { getDb } from '../../../../utils/db'
import { storeAsset } from '../../../../utils/assets'

// Custom multipart parser that handles large files reliably (avoids h3's internal parser limits)
async function parseMultipartFile(req: IncomingMessage, boundary: string) {
  const chunks: Buffer[] = []
  await new Promise<void>((resolve, reject) => {
    req.on('data', (chunk: Buffer | unknown) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as ArrayBuffer)))
    req.on('end', resolve)
    req.on('error', reject)
  })
  const body = Buffer.concat(chunks)

  const startDelim = Buffer.from(`--${boundary}`)
  const partDelim = Buffer.from(`\r\n--${boundary}`)

  // Find first boundary
  let pos = body.indexOf(startDelim)
  if (pos === -1) return null
  pos += startDelim.length

  while (pos < body.length) {
    // Skip \r\n after boundary (or -- for close delimiter)
    const twoBytes = body.slice(pos, pos + 2).toString()
    if (twoBytes === '--') break  // close delimiter
    if (twoBytes === '\r\n') pos += 2
    else break

    // Find end of headers (\r\n\r\n)
    const headerEnd = body.indexOf('\r\n\r\n', pos)
    if (headerEnd === -1) break

    const headers = body.slice(pos, headerEnd).toString()
    const dataStart = headerEnd + 4

    // Find next boundary
    const nextBound = body.indexOf(partDelim, dataStart)
    const dataEnd = nextBound === -1 ? body.length : nextBound

    const nameMatch = headers.match(/Content-Disposition:[^\r\n]*\sname="([^"]+)"/i)
    const filenameMatch = headers.match(/Content-Disposition:[^\r\n]*\sfilename="([^"]+)"/i)
    const typeMatch = headers.match(/Content-Type:\s*([^\r\n]+)/i)

    const name = nameMatch?.[1] ?? ''
    if (name === 'file' || name === 'image') {
      return {
        name,
        filename: filenameMatch?.[1] ?? 'upload',
        type: typeMatch?.[1]?.trim() ?? 'application/octet-stream',
        data: body.slice(dataStart, dataEnd),
      }
    }

    if (nextBound === -1) break
    pos = nextBound + partDelim.length
  }

  return null
}

export default defineEventHandler(async (event) => {
  const campaignId = Number(getRouterParam(event, 'id'))
  const db = getDb()
  if (!Number.isSafeInteger(campaignId) || campaignId < 1 || !db.prepare('SELECT 1 FROM campaigns WHERE id = ? AND deleted_at IS NULL').get(campaignId)) throw createError({ statusCode: 404, message: 'Campaign not found' })

  const contentType = getRequestHeader(event, 'content-type') ?? ''
  const boundaryMatch = contentType.match(/boundary=([^\s;]+)/)
  if (!boundaryMatch) throw createError({ statusCode: 400, message: 'Multipart boundary missing' })

  const file = await parseMultipartFile(event.node.req, boundaryMatch[1]!)
  if (!file?.filename || !file.data.length) throw createError({ statusCode: 400, message: 'File required' })

  const isImage = file.type.startsWith('image/')
  const isPdf = file.type.startsWith('application/pdf') || file.filename.toLowerCase().endsWith('.pdf')
  if (!isImage && !isPdf) throw createError({ statusCode: 400, message: 'Only images and PDFs are allowed' })

  // Normalize ambiguous mimeType (octet-stream from some browsers) using file extension
  const mimeType = (file.type === 'application/octet-stream' || !file.type)
    ? (isPdf ? 'application/pdf' : file.type)
    : file.type

  return await storeAsset(db, { campaignId, filename: file.filename, mimeType, data: file.data })
})
