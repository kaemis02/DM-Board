import { getDb } from '../../utils/db'
import { inspectAssetStorage } from '../../utils/assets'

export default defineEventHandler(() => inspectAssetStorage(getDb()))
