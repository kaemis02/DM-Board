<template>
  <v-container>
    <!-- Page Header -->
    <div class="mb-6">
      <h1 class="text-headline-large mb-2">
        {{ $t('settings.title') }}
      </h1>
      <p class="text-medium-emphasis">
        {{ $t('settings.subtitle') }}
      </p>
    </div>

    <!-- Appearance Section -->
    <v-card class="mt-6">
      <v-card-text>
        <div class="mb-4">
          <h2 class="text-headline-small mb-2">
            {{ $t('settings.appearance.title') }}
          </h2>
          <p class="text-medium-emphasis text-body-medium">
            {{ $t('settings.appearance.description') }}
          </p>
        </div>

        <div class="theme-grid">
          <button
            v-for="name in availableThemes"
            :key="name"
            class="theme-swatch"
            :class="{ 'theme-swatch--active': currentTheme === name }"
            :title="$t(`themes.${name}`)"
            @click="setCampaignTheme(name)"
          >
            <span
              class="theme-swatch__bg"
              :style="{ background: getThemeSwatch(name).background }"
            >
              <span
                class="theme-swatch__accent"
                :style="{ background: getThemeSwatch(name).primary }"
              />
            </span>
            <span class="theme-swatch__label">{{ $t(`themes.${name}`) }}</span>
          </button>
        </div>
      </v-card-text>
    </v-card>

    <!-- Language Section -->
    <v-card class="mt-6">
      <v-card-text>
        <div class="mb-4">
          <h2 class="text-headline-small mb-2">
            {{ $t('settings.language.title') }}
          </h2>
          <p class="text-medium-emphasis text-body-medium">
            {{ $t('settings.language.description') }}
          </p>
        </div>

        <v-select
          :model-value="locale"
          :items="languageOptions"
          item-title="name"
          item-value="code"
          max-width="360"
          variant="outlined"
          hide-details
          @update:model-value="changeLanguage"
        >
          <template #selection="{ item }">
            <div class="d-flex align-center ga-3">
              <Icon :icon="item.flagIcon" width="24" height="18" />
              <span>{{ item.name }}</span>
            </div>
          </template>
          <template #item="{ props: itemProps, item }">
            <v-list-item v-bind="itemProps">
              <template #prepend>
                <Icon :icon="item.flagIcon" width="24" height="18" class="mr-3" />
              </template>
            </v-list-item>
          </template>
        </v-select>
      </v-card-text>
    </v-card>

    <!-- Logs Section -->
    <v-card id="data" class="mt-6">
      <v-card-text>
        <div class="mb-4">
          <h2 class="text-headline-small mb-2">
            {{ $t('settings.sections.logs') }}
          </h2>
          <p class="text-medium-emphasis text-body-medium">
            {{ $t('settings.logs.subtitle') }}
          </p>
        </div>

        <!-- Log Path Info -->
        <v-alert v-if="logPath" type="info" variant="tonal" density="compact" class="mb-4">
          <div class="text-body-small">
            <strong>{{ $t('settings.logs.logPath') }}:</strong><br />
            {{ logPath }}
          </div>
        </v-alert>

        <div class="mt-2 text-body-small text-medium-emphasis">
          {{ $t('settings.logs.hint') }}
        </div>
      </v-card-text>
    </v-card>

    <!-- Data section: imports, exports and operational links live in Settings. -->
    <v-card class="mt-6">
      <v-card-text>
        <h2 class="text-headline-small mb-2">{{ $t('settings.sections.data') }}</h2>
        <p class="text-medium-emphasis text-body-medium mb-4">{{ $t('settings.data.subtitle') }}</p>
        <div class="d-flex flex-wrap ga-3">
          <v-btn prepend-icon="mdi-export" variant="outlined" :disabled="!activeCampaignId" @click="showExportDialog = true">
            {{ $t('campaigns.export.title') }}
          </v-btn>
          <v-btn prepend-icon="mdi-import" variant="outlined" @click="showImportDialog = true">
            {{ $t('campaigns.import.title') }}
          </v-btn>
          <v-btn prepend-icon="mdi-school-outline" variant="outlined" @click="openTutorial">
            {{ $t('settings.tutorial.button') }}
          </v-btn>
        </div>
      </v-card-text>
    </v-card>

    <!-- Playfulness / Easter eggs -->
    <v-card class="mt-6">
      <v-card-text>
        <div class="mb-4">
          <h2 class="text-headline-small mb-2">
            {{ $t('playfulness.title') }}
          </h2>
          <p class="text-medium-emphasis text-body-medium mb-0">
            {{ $t('playfulness.description') }}
          </p>
        </div>

        <v-switch
          :model-value="folderAnimationsEnabled"
          :label="$t('playfulness.folderAnimationsLabel')"
          :hint="$t('playfulness.folderAnimationsHint')"
          persistent-hint
          color="primary"
          inset
          density="comfortable"
          @update:model-value="setFolderAnimationsEnabled"
        />
      </v-card-text>
    </v-card>

    <!-- Success/Error Snackbar -->
    <v-snackbar v-model="snackbar.show" :color="snackbar.color" :timeout="3000">
      {{ snackbar.message }}
    </v-snackbar>

    <CampaignExportDialog v-if="activeCampaignId" v-model="showExportDialog" :campaign-id="activeCampaignId" />
    <CampaignImportDialog v-model="showImportDialog" />
  </v-container>
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'
import { SUPPORTED_LOCALES, isAppLocale, type AppLocale } from '~~/types/locale'
import { useFolderAnimationSettings } from '~/composables/useFolderAnimations'
import { getThemeSwatch } from '~/composables/themes'
import { useCampaignTheme } from '~/composables/useCampaignTheme'
import CampaignExportDialog from '~/components/campaigns/CampaignExportDialog.vue'
import CampaignImportDialog from '~/components/campaigns/CampaignImportDialog.vue'

const { locale, setLocale } = useI18n()
const { current: currentTheme, available: availableThemes, setTheme: setCampaignTheme } = useCampaignTheme()
const campaignStore = useCampaignStore()
const activeCampaignId = computed(() => campaignStore.activeCampaignIdNumber)
const showExportDialog = ref(false)
const showImportDialog = ref(false)
const tutorialRequest = useState<number>('onboarding-tutorial-request', () => 0)
const languageOptions = SUPPORTED_LOCALES
const localeCookie = useCookie<AppLocale>('locale', { maxAge: 60 * 60 * 24 * 365 })

function changeLanguage(value: unknown) {
  if (!isAppLocale(value)) return
  setLocale(value)
  localeCookie.value = value
}

function openTutorial() {
  tutorialRequest.value++
}

// Playful folder hover animations (kobold, snake, spaceship, …)
const folderAnimationSettings = useFolderAnimationSettings()
const folderAnimationsEnabled = folderAnimationSettings.enabled
function setFolderAnimationsEnabled(value: boolean | null) {
  folderAnimationSettings.setEnabled(value ?? false)
}

const logPath = ref<string | null>(null)

const snackbar = ref({
  show: false,
  message: '',
  color: 'success',
})

// Load settings on mount
onMounted(() => {
  loadLogPath()
})

// Load log path from backend
async function loadLogPath() {
  try {
    const result = await $fetch<{ logPath: string, logDir: string }>('/api/log-info/path')
    logPath.value = result.logPath
  }
  catch (error) {
    console.error('[Settings] Failed to load log path:', error)
  }
}
</script>

<style scoped>
.theme-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.theme-swatch {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 8px;
  border: 2px solid transparent;
  border-radius: 10px;
  cursor: pointer;
  background: transparent;
  transition: border-color 0.15s, transform 0.1s;
  min-width: 80px;
}

.theme-swatch:hover {
  border-color: rgba(var(--v-theme-primary), 0.4);
  transform: translateY(-1px);
}

.theme-swatch--active {
  border-color: rgb(var(--v-theme-primary));
}

.theme-swatch__bg {
  width: 64px;
  height: 40px;
  border-radius: 6px;
  display: block;
  position: relative;
  overflow: hidden;
}

.theme-swatch__accent {
  position: absolute;
  bottom: 5px;
  right: 5px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  display: block;
}

.theme-swatch__label {
  font-size: 11px;
  color: rgba(var(--v-theme-on-surface), 0.8);
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 76px;
}
</style>
