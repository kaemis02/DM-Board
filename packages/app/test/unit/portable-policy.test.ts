import { describe, expect, it } from 'vitest'
import { portableCampaignPreferences } from '../../server/utils/portable-policy'

describe('portable campaign secret boundary', () => {
  it('only includes approved campaign content preferences', () => {
    const rows = [
      { key: 'stats.layout', value: '{"widgets":[]}' },
      { key: 'dashboard.viewport', value: '{"zoom":1}' },
      { key: 'integration.token', value: 'private' },
      { key: 'unknown', value: 'ignored' },
      { key: 'boards.token', value: 'private' },
      { key: 'system_config', value: '{"nested":[{"apiKey":"private"}]}' },
      { key: 'scheduling', value: '{"oauth":{"refresh_token":"private"}}' },
    ]
    expect(portableCampaignPreferences(rows)).toEqual(rows.slice(0, 2))
  })
})
