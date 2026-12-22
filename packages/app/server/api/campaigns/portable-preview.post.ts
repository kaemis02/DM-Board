import { getDb } from '../../utils/db'
import { previewPortablePackage } from '../../utils/portable-import'
import { readPortableRequest, portableApiOperation } from '../../utils/portable-request'

export default defineEventHandler(event => portableApiOperation(async () => previewPortablePackage(getDb(), await readPortableRequest(event))))
