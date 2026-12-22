<template>
  <div>
    <v-btn class="quick-capture-trigger" icon="mdi-plus" color="secondary" :aria-label="$t('quickCapture.open')" @click="open = true" />
    <v-dialog v-model="open" max-width="500">
      <v-card>
        <v-card-title>{{ $t('quickCapture.title') }}</v-card-title>
        <v-card-text>
          <v-select v-model="type" :items="types" item-title="label" item-value="value" :label="$t('quickCapture.type')" variant="outlined" />
          <v-text-field v-if="type !== 'note'" v-model="name" :label="$t('common.name')" variant="outlined" autofocus />
          <v-textarea v-model="content" :label="type === 'note' ? $t('quickCapture.note') : $t('common.description')" variant="outlined" rows="4" />
        </v-card-text>
        <v-card-actions>
          <v-spacer /><v-btn variant="text" @click="open = false">{{ $t('common.cancel') }}</v-btn>
          <v-btn color="primary" :loading="saving" :disabled="!canSave" @click="save">{{ $t('quickCapture.save') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup lang="ts">
const campaignStore = useCampaignStore()
const { t } = useI18n()
const open = ref(false)
const type = ref<'note' | 'NPC' | 'Item'>('note')
const name = ref('')
const content = ref('')
const saving = ref(false)
const types = computed(() => [
  { value: 'note', label: t('quickCapture.types.note') },
  { value: 'NPC', label: t('quickCapture.types.npc') },
  { value: 'Item', label: t('quickCapture.types.item') },
])
const canSave = computed(() => !!campaignStore.activeCampaignId && (type.value === 'note' ? !!content.value.trim() : !!name.value.trim()))

watch(open, (value) => {
  if (!value) {
    name.value = ''
    content.value = ''
  }
})
async function save() {
  if (!canSave.value || saving.value) return
  saving.value = true
  try {
    if (type.value === 'note') await $fetch('/api/notes', { method: 'POST', body: { campaignId: campaignStore.activeCampaignId, content: content.value } })
    else await $fetch(`/api/${type.value === 'NPC' ? 'npcs' : 'items'}`, { method: 'POST', body: { campaignId: campaignStore.activeCampaignId, name: name.value, description: content.value || undefined } })
    open.value = false
  }
  finally {
    saving.value = false
  }
}
</script>

<style scoped>
.quick-capture-trigger { position: fixed; right: 20px; bottom: 140px; z-index: 1100; }
</style>
