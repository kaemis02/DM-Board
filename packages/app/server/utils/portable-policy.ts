const allowedRoots = new Set(['stats', 'dashboard', 'boards', 'game_system', 'system_config', 'scheduling'])
const sensitiveKey = /token|secret|password|credential|authorization|api.?key|oauth/i

function containsSecret(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(containsSecret)
  if (value && typeof value === 'object') {
    return Object.entries(value).some(([key, nested]) => sensitiveKey.test(key) || containsSecret(nested))
  }
  if (typeof value === 'string') {
    try {
      return containsSecret(JSON.parse(value))
    }
    catch { return false }
  }
  return false
}

/** System-managed secrets are excluded; free-text campaign notes remain user content. */
export function portableCampaignPreferences(rows: Array<{ key: string, value: string }>) {
  return rows.filter(({ key, value }) => {
    const root = key.split('.')[0]!
    return allowedRoots.has(root) && !sensitiveKey.test(key) && !containsSecret(value)
  }).map(({ key, value }) => ({ key, value }))
}
