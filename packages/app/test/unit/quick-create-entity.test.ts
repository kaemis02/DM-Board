// @vitest-environment happy-dom
import { shallowMount } from '@vue/test-utils'
import { ref, shallowRef } from 'vue'
import { afterEach, expect, it, vi } from 'vitest'
import QuickCreateEntityDialog from '../../app/components/dashboard/QuickCreateEntityDialog.vue'

afterEach(() => vi.unstubAllGlobals())

it('retries a failed image upload without creating the entity twice', async () => {
  vi.stubGlobal('ref', ref)
  vi.stubGlobal('shallowRef', shallowRef)
  vi.stubGlobal('useI18n', () => ({ t: (key: string) => key }))
  const fetch = vi.fn()
    .mockResolvedValueOnce({ id: 12, uuid: 'entity-uuid', name: 'Test', description: '' })
    .mockRejectedValueOnce(new Error('upload failed'))
    .mockResolvedValueOnce({ imageUrl: 'picture.png' })
  vi.stubGlobal('$fetch', fetch)
  const wrapper = shallowMount(QuickCreateEntityDialog, {
    props: { modelValue: true, kind: 'npc', campaignId: 7 },
    global: { mocks: { $t: (key: string) => key } },
  })
  const state = wrapper.vm.$.setupState as unknown as { name: string, image: File, submit: () => Promise<void> }
  state.name = 'Test'
  state.image = new File(['x'], 'test.png', { type: 'image/png' })
  await state.submit()
  expect(wrapper.emitted('created')).toBeUndefined()
  await state.submit()
  expect(fetch.mock.calls.map(call => call[0])).toEqual(['/api/npcs', '/api/entities/12/upload-image', '/api/entities/12/upload-image'])
  expect(wrapper.emitted('created')?.[0]).toEqual(['npc', { id: 12, uuid: 'entity-uuid', name: 'Test', description: '', image_url: 'picture.png' }])
  wrapper.unmount()
})
