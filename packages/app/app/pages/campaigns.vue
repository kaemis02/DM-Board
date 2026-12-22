<template>
  <v-container>
    <UiPageHeader :title="$t('campaigns.title')" :subtitle="$t('campaigns.subtitle')">
      <template #actions>
        <v-btn
          color="primary"
          prepend-icon="mdi-plus"
          size="large"
          @click="showCreateDialog = true"
        >
          {{ $t('campaigns.create') }}
        </v-btn>
      </template>
    </UiPageHeader>

    <v-row v-if="pending">
      <v-col v-for="i in 3" :key="i" cols="12" md="6" lg="4">
        <v-skeleton-loader type="card" />
      </v-col>
    </v-row>

    <v-row v-else-if="campaigns && campaigns.length > 0">
      <v-col v-for="campaign in campaigns" :key="campaign.id" cols="12" md="6" lg="4">
        <v-card hover class="h-100 d-flex flex-column" @click="selectCampaign(campaign)">
          <v-card-title class="d-flex align-center">
            <v-icon icon="mdi-sword-cross" class="mr-2" color="primary" />
            {{ campaign.name }}
          </v-card-title>
          <v-card-text class="flex-grow-1">
            <div v-if="campaign.description" class="text-body-medium mb-4">
              {{ campaign.description }}
            </div>
            <div v-else class="text-body-medium text-disabled mb-4">
              {{ $t('campaigns.noDescription') }}
            </div>
            <div class="text-body-small text-medium-emphasis">
              {{ $t('campaigns.created') }}: {{ formatDate(campaign.created_at) }}
            </div>
          </v-card-text>
          <v-card-actions>
            <v-btn variant="text" prepend-icon="mdi-pencil" @click.stop="editCampaign(campaign)">
              {{ $t('common.edit') }}
            </v-btn>
            <v-spacer />
            <v-btn
              variant="text"
              color="error"
              prepend-icon="mdi-delete"
              @click.stop="deleteCampaign(campaign)"
            >
              {{ $t('common.delete') }}
            </v-btn>
          </v-card-actions>
        </v-card>
      </v-col>
    </v-row>

    <ClientOnly v-else>
      <v-empty-state
        icon="mdi-sword-cross"
        :title="$t('campaigns.empty')"
        :text="$t('campaigns.emptyText')"
      >
        <template #actions>
          <v-btn color="primary" prepend-icon="mdi-plus" @click="showCreateDialog = true">
            {{ $t('campaigns.create') }}
          </v-btn>
        </template>
      </v-empty-state>
      <template #fallback>
        <v-container class="text-center py-16">
          <v-icon icon="mdi-sword-cross" size="64" color="grey" class="mb-4" />
          <h2 class="text-headline-medium mb-2">{{ $t('campaigns.empty') }}</h2>
          <p class="text-body-large text-medium-emphasis mb-4">{{ $t('campaigns.emptyText') }}</p>
          <v-btn color="primary" prepend-icon="mdi-plus" @click="showCreateDialog = true">
            {{ $t('campaigns.create') }}
          </v-btn>
        </v-container>
      </template>
    </ClientOnly>

    <!-- Create/Edit Campaign Dialog -->
    <v-dialog v-model="showCreateDialog" max-width="660">
      <v-card>
        <v-card-title class="campaign-dialog-title">
          <v-icon :icon="editingCampaign ? 'mdi-pencil' : 'mdi-plus-circle-outline'" size="20" class="mr-2" color="primary" />
          {{ editingCampaign ? $t('campaigns.edit') : $t('campaigns.create') }}
        </v-card-title>
        <v-divider />
        <v-card-text class="pt-5">
          <v-text-field
            v-model="campaignForm.name"
            :label="$t('campaigns.name')"
            :rules="[(v) => !!v || $t('campaigns.nameRequired')]"
            variant="outlined"
            density="comfortable"
            class="mb-4"
          />
          <v-textarea
            v-model="campaignForm.description"
            :label="$t('campaigns.description')"
            variant="outlined"
            density="comfortable"
            rows="3"
          />

          <!-- Game system picker — only shown when creating, not editing -->
          <div v-if="!editingCampaign" class="mt-6">
            <div class="gs-label">
              <v-icon size="14" class="mr-1">mdi-gamepad-variant-outline</v-icon>
              {{ $t('campaigns.gameSystem') }}
            </div>
            <div class="game-system-grid">
              <v-tooltip
                v-for="sys in GAME_SYSTEMS"
                :key="sys.key"
                :text="sys.tooltip"
                location="top"
              >
                <template #activator="{ props: ttProps }">
                  <div
                    v-bind="ttProps"
                    class="game-system-card"
                    :class="{ 'game-system-card--selected': campaignForm.gameSystem === sys.key }"
                    @click="campaignForm.gameSystem = sys.key"
                  >
                    <v-icon
                      :icon="sys.icon"
                      size="36"
                      class="gs-icon"
                      :style="campaignForm.gameSystem === sys.key ? 'color: var(--dm-accent, #c9a84c)' : undefined"
                    />
                    <div class="game-system-name">{{ sys.name }}</div>
                    <div class="game-system-desc">{{ sys.desc }}</div>
                  </div>
                </template>
              </v-tooltip>
            </div>
            <v-alert
              type="warning"
              variant="tonal"
              density="compact"
              class="mt-3"
              icon="mdi-lock-outline"
            >
              {{ $t('campaigns.gameSystemFinal') }}
            </v-alert>
          </div>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="closeDialog">
            {{ $t('common.cancel') }}
          </v-btn>
          <v-btn
            color="primary"
            :disabled="!campaignForm.name"
            :loading="saving"
            @click="saveCampaign"
          >
            {{ editingCampaign ? $t('common.save') : $t('common.create') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Delete Confirmation Dialog -->
    <UiDeleteConfirmDialog
      v-model="showDeleteDialog"
      :title="$t('campaigns.deleteTitle')"
      :message="$t('campaigns.deleteConfirm', { name: deletingCampaign?.name })"
      :loading="deleting"
      @confirm="confirmDelete"
      @cancel="showDeleteDialog = false"
    />

  </v-container>
</template>

<script setup lang="ts">
interface Campaign {
  id: number
  name: string
  description: string | null
  created_at: string
  updated_at: string
}

const router = useRouter()
const campaignStore = useCampaignStore()
const entitiesStore = useEntitiesStore()

// Load campaigns from store
onMounted(async () => {
  await campaignStore.loadCampaigns()
})

const campaigns = computed(() => campaignStore.campaigns)
const pending = computed(() => campaignStore.loading)

// Form state
const showCreateDialog = ref(false)
const showDeleteDialog = ref(false)
const editingCampaign = ref<Campaign | null>(null)
const deletingCampaign = ref<Campaign | null>(null)
const saving = ref(false)
const deleting = ref(false)

const GAME_SYSTEMS = [
  { key: 'dnd5e', name: 'D&D 5e', icon: 'mdi-sword-cross', desc: 'Dungeons & Dragons', tooltip: 'Dungeons & Dragons 5th Edition — the world\'s most popular tabletop RPG' },
  { key: 'pf2e', name: 'Pathfinder 2e', icon: 'mdi-compass-rose', desc: 'Paizo Publishing', tooltip: 'Pathfinder 2nd Edition — a tactical fantasy RPG with deep character customization' },
  { key: 'savage-worlds', name: 'Savage Worlds', icon: 'mdi-fire', desc: 'Fast! Furious! Fun!', tooltip: 'Savage Worlds — a fast, flexible, setting-agnostic action RPG' },
  { key: 'other', name: 'Other', icon: 'mdi-dice-multiple-outline', desc: 'Custom / Homebrew', tooltip: 'Any other game system or custom homebrew ruleset' },
]

const campaignForm = ref({
  name: '',
  description: '',
  gameSystem: 'other' as string,
})

function formatDate(dateString: string) {
  return new Date(dateString).toLocaleDateString('de-DE', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

async function selectCampaign(campaign: Campaign) {
  // Set active campaign in store
  campaignStore.setActiveCampaign(campaign.id)

  // Clear old entities when switching campaigns
  entitiesStore.clearAll()

  // Navigate to main app
  router.push('/')
}

function editCampaign(campaign: Campaign) {
  editingCampaign.value = campaign
  campaignForm.value = {
    name: campaign.name,
    description: campaign.description || '',
    gameSystem: 'other',
  }
  showCreateDialog.value = true
}

function deleteCampaign(campaign: Campaign) {
  deletingCampaign.value = campaign
  showDeleteDialog.value = true
}

async function saveCampaign() {
  if (!campaignForm.value.name) return

  saving.value = true

  try {
    if (editingCampaign.value) {
      await campaignStore.updateCampaign(editingCampaign.value.id, {
        name: campaignForm.value.name,
        description: campaignForm.value.description,
      })
    }
    else {
      const created = await campaignStore.createCampaign({
        name: campaignForm.value.name,
        description: campaignForm.value.description,
      })
      if (campaignForm.value.gameSystem && campaignForm.value.gameSystem !== 'other') {
        const sys = GAME_SYSTEMS.find(s => s.key === campaignForm.value.gameSystem)
        await $fetch(`/api/campaigns/${created.id}/game-system`, {
          method: 'PUT',
          body: { id: campaignForm.value.gameSystem, name: sys?.name ?? campaignForm.value.gameSystem },
        })
        // Reference Data is local/static. It is not downloaded or regenerated from the Internet.
      }
    }
    closeDialog()
  }
  catch (error) {
    console.error('Failed to save campaign:', error)
  }
  finally {
    saving.value = false
  }
}

async function confirmDelete() {
  if (!deletingCampaign.value) return

  deleting.value = true

  try {
    await campaignStore.deleteCampaign(deletingCampaign.value.id)
    showDeleteDialog.value = false
    deletingCampaign.value = null
  }
  catch (error) {
    console.error('Failed to delete campaign:', error)
  }
  finally {
    deleting.value = false
  }
}

function closeDialog() {
  showCreateDialog.value = false
  editingCampaign.value = null
  campaignForm.value = {
    name: '',
    description: '',
    gameSystem: 'other',
  }
}
</script>

<style scoped>
.campaign-dialog-title {
  font-family: var(--dm-font-brand, 'Cinzel', Georgia);
  font-size: 1rem;
  letter-spacing: 0.04em;
  display: flex;
  align-items: center;
  padding: 16px 20px;
}

.gs-label {
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--dm-accent, #c9a84c);
  display: flex;
  align-items: center;
  margin-bottom: 12px;
}

.game-system-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
  justify-items: center;
}

.game-system-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  gap: 6px;
  padding: 16px 8px 14px;
  border-radius: 10px;
  border: 1.5px solid rgba(255,255,255,0.1);
  background: var(--dm-glass-bg, rgba(255,255,255,0.04));
  cursor: pointer;
  transition: all 0.15s ease;
  text-align: center;
  user-select: none;
  min-height: 110px;
  position: relative;
  overflow: visible;
}

.game-system-card:hover {
  border-color: rgba(255,255,255,0.3);
  background: rgba(255,255,255,0.08);
  transform: translateY(-2px) scale(1.02);
  box-shadow: 0 4px 16px rgba(0,0,0,0.3);
}

.game-system-card--selected {
  border: 2px solid var(--dm-accent, #c9a84c);
  background: color-mix(in srgb, var(--dm-accent, #c9a84c) 12%, transparent);
  box-shadow: 0 0 16px color-mix(in srgb, var(--dm-accent, #c9a84c) 30%, transparent),
              0 2px 8px rgba(0,0,0,0.4);
  transform: translateY(-1px);
}

.game-system-card--selected::after {
  content: '';
  position: absolute;
  bottom: 6px;
  left: 50%;
  transform: translateX(-50%);
  width: 20px;
  height: 2px;
  background: var(--dm-accent, #c9a84c);
  border-radius: 2px;
}

.gs-icon {
  flex-shrink: 0;
  color: rgba(var(--v-theme-on-surface), 0.58) !important;
  transition: transform 0.15s;
}
.game-system-card--selected .gs-icon {
  color: var(--dm-accent, #c9a84c) !important;
}

.game-system-card:hover .gs-icon {
  transform: scale(1.1);
}

.game-system-name {
  font-family: var(--dm-font-brand, 'Cinzel', Georgia);
  font-size: 0.75rem;
  font-weight: 700;
  line-height: 1.3;
  white-space: pre-line;
  letter-spacing: 0.02em;
}

.game-system-desc {
  font-size: 0.63rem;
  line-height: 1.2;
  color: var(--dm-text-secondary, rgba(200,210,255,0.55));
}
</style>
