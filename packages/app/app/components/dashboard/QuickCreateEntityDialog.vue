<template>
  <v-dialog :model-value="modelValue" max-width="420" persistent @update:model-value="value => { if (!value && !busy) close() }">
    <v-card :title="$t(`boards.quickCreate.${kind}`)">
      <v-card-text>
        <v-form @submit.prevent="submit">
          <v-text-field v-model="name" :label="$t('boards.quickCreate.name')" :disabled="!!created || busy" autofocus maxlength="200" required />
          <v-textarea v-model="description" :label="$t('boards.quickCreate.description')" :disabled="!!created || busy" rows="2" auto-grow />
          <label class="quick-image-label" for="quick-entity-image">{{ $t('boards.quickCreate.image') }}</label>
          <input id="quick-entity-image" type="file" accept="image/png,image/jpeg,image/gif,image/webp" :disabled="busy" @change="chooseImage" />
          <v-alert v-if="failure" type="error" density="compact" class="mt-3">{{ failure }}</v-alert>
          <div class="d-flex justify-end ga-2 mt-4">
            <v-btn variant="text" :disabled="busy" @click="close">{{ $t('boards.quickCreate.cancel') }}</v-btn>
            <v-btn type="submit" color="primary" :loading="busy" :disabled="!name.trim()">{{ $t('boards.quickCreate.save') }}</v-btn>
          </div>
        </v-form>
      </v-card-text>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
type EntityKind = 'npc' | 'location' | 'item'
type CreatedEntity = { id: number, uuid: string, name: string, description: string | null, image_url?: string }
const props = defineProps<{ modelValue: boolean, kind: EntityKind, campaignId: number }>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean], 'created': [kind: EntityKind, entity: CreatedEntity] }>()
const { t } = useI18n()
const name = ref(''), description = ref(''), busy = ref(false), failure = ref('')
const image = shallowRef<File | null>(null), created = shallowRef<CreatedEntity | null>(null)
const paths: Record<EntityKind, string> = { npc: 'npcs', location: 'locations', item: 'items' }
function chooseImage(event: Event) {
  image.value = (event.target as HTMLInputElement).files?.[0] ?? null
}
function close() {
  // A successfully created entity must receive its tile even if the optional upload was cancelled.
  if (created.value) emit('created', props.kind, created.value)
  emit('update:modelValue', false)
  name.value = ''
  description.value = ''
  image.value = null
  created.value = null
  failure.value = ''
}
async function submit() {
  if (busy.value || !name.value.trim()) return
  busy.value = true
  failure.value = ''
  try {
    if (!created.value) created.value = await $fetch<CreatedEntity>(`/api/${paths[props.kind]}`, { method: 'POST', body: { name: name.value.trim(), description: description.value.trim(), campaignId: props.campaignId } })
    if (image.value) {
      const form = new FormData()
      form.append('file', image.value)
      const uploaded = await $fetch<{ imageUrl: string }>(`/api/entities/${created.value.id}/upload-image`, { method: 'POST', body: form })
      created.value = { ...created.value, image_url: uploaded.imageUrl }
    }
    close()
  }
  catch { failure.value = created.value ? t('boards.quickCreate.uploadError') : t('boards.quickCreate.createError') }
  finally { busy.value = false }
}
</script>

<style scoped>
.quick-image-label { display: block; font-size: 0.85rem; margin-bottom: 0.4rem; color: var(--dm-text-secondary); }
input[type='file'] { max-width: 100%; font-size: 0.85rem; }
</style>
