<template>
  <v-dialog v-model="open" max-width="720" persistent>
    <v-card class="onboarding-card">
      <v-card-title class="d-flex align-center ga-3 pa-5 pb-3">
        <v-avatar color="primary" variant="tonal" size="42">
          <v-icon :icon="currentStep.icon" />
        </v-avatar>
        <div class="flex-grow-1">
          <div class="text-h5">{{ $t(`tutorial.steps.${currentStep.key}.title`) }}</div>
          <div class="text-body-small text-medium-emphasis">{{ $t('tutorial.stepOf', { current: index + 1, total: steps.length }) }}</div>
        </div>
        <v-menu location="bottom end">
          <template #activator="{ props }">
            <v-btn
              v-bind="props"
              icon="mdi-translate"
              variant="text"
              :aria-label="$t('tutorial.language')"
            />
          </template>
          <v-list density="compact" min-width="170">
            <v-list-item
              prepend-icon="mdi-flag-outline"
              :title="$t('tutorial.spanish')"
              :active="locale === 'es'"
              @click="changeLanguage('es')"
            />
            <v-list-item
              prepend-icon="mdi-flag-outline"
              :title="$t('tutorial.english')"
              :active="locale === 'en'"
              @click="changeLanguage('en')"
            />
          </v-list>
        </v-menu>
        <v-btn icon="mdi-close" variant="text" :aria-label="$t('common.close')" @click="skip" />
      </v-card-title>

      <v-progress-linear :model-value="progress" color="primary" height="3" />

      <v-card-text class="pa-5">
        <div class="tutorial-illustration" :class="`tutorial-illustration--${currentStep.key}`">
          <v-icon :icon="currentStep.icon" size="64" />
        </div>
        <p class="text-body-large tutorial-copy">
          {{ $t(`tutorial.steps.${currentStep.key}.description`) }}
        </p>
        <v-alert
          v-if="currentStep.key === 'welcome' && !campaignStore.hasActiveCampaign"
          class="mb-4"
          type="info"
          variant="tonal"
          density="comfortable"
        >
          <div>{{ $t('tutorial.waitingForCampaign') }}</div>
          <v-btn class="mt-3" size="small" variant="flat" color="primary" @click="goToCampaigns">
            {{ $t('tutorial.createCampaign') }}
          </v-btn>
        </v-alert>
        <v-list class="tutorial-points" density="compact">
          <v-list-item v-for="point in currentStep.points" :key="point">
            <v-list-item-title>{{ $t(`tutorial.steps.${currentStep.key}.points.${point}`) }}</v-list-item-title>
            <template #prepend><v-icon icon="mdi-check-circle-outline" color="primary" size="20" /></template>
          </v-list-item>
        </v-list>
      </v-card-text>

      <v-card-actions class="pa-5 pt-0">
        <v-btn variant="text" @click="skip">{{ $t('tutorial.skip') }}</v-btn>
        <v-spacer />
        <v-btn v-if="index > 0" variant="text" prepend-icon="mdi-arrow-left" @click="previous">
          {{ $t('tutorial.back') }}
        </v-btn>
        <v-btn
          color="primary"
          variant="flat"
          append-icon="mdi-arrow-right"
          :disabled="index === 0 && !campaignStore.hasActiveCampaign"
          @click="next"
        >
          {{ index === steps.length - 1 ? $t('tutorial.finish') : $t('tutorial.next') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { isAppLocale, type AppLocale } from '~~/types/locale'

interface TutorialStep {
  key: 'welcome' | 'dashboard' | 'play' | 'encounters' | 'reference' | 'settings'
  icon: string
  route?: string
  points: string[]
}

const STORAGE_KEY = 'dm-board-onboarding-completed'
const open = ref(false)
const index = ref(0)
const request = useState<number>('onboarding-tutorial-request', () => 0)
const campaignStore = useCampaignStore()
const router = useRouter()
const { locale, setLocale } = useI18n()
const localeCookie = useCookie<AppLocale>('locale', { maxAge: 60 * 60 * 24 * 365 })

const steps: TutorialStep[] = [
  { key: 'welcome', icon: 'mdi-compass-outline', points: ['campaigns', 'language'] },
  { key: 'dashboard', icon: 'mdi-view-dashboard-outline', route: '/dashboard', points: ['boards', 'context', 'viewer'] },
  { key: 'play', icon: 'mdi-account-group-outline', route: '/npcs', points: ['entities', 'folders', 'details'] },
  { key: 'encounters', icon: 'mdi-sword-cross', route: '/encounters', points: ['initiative', 'effects', 'turns'] },
  { key: 'reference', icon: 'mdi-database-outline', route: '/reference-data', points: ['systems', 'tables', 'local'] },
  { key: 'settings', icon: 'mdi-cog-outline', route: '/settings', points: ['appearance', 'data', 'replay'] },
]

const currentStep = computed(() => steps[index.value]!)
const progress = computed(() => ((index.value + 1) / steps.length) * 100)

function markCompleted() {
  if (import.meta.client) localStorage.setItem(STORAGE_KEY, '1')
}

function skip() {
  markCompleted()
  open.value = false
}

function openTutorial() {
  index.value = 0
  open.value = true
}

function changeLanguage(value: AppLocale) {
  if (!isAppLocale(value)) return
  setLocale(value)
  localeCookie.value = value
}

async function goToCampaigns() {
  open.value = false
  await router.push('/campaigns')
}

async function next() {
  if (index.value === steps.length - 1) {
    markCompleted()
    open.value = false
    return
  }
  if (!campaignStore.hasActiveCampaign) {
    index.value = 0
    await goToCampaigns()
    return
  }

  const nextIndex = index.value + 1
  const nextStep = steps[nextIndex]
  if (nextStep?.route) {
    await router.push(nextStep.route)
    await nextTick()
  }
  index.value = nextIndex
}

async function previous() {
  index.value = Math.max(0, index.value - 1)
  const route = currentStep.value.route
  if (route && campaignStore.hasActiveCampaign) {
    await router.push(route)
    await nextTick()
  }
}

onMounted(() => {
  campaignStore.initFromCookie()
  if (localStorage.getItem(STORAGE_KEY) !== '1') window.setTimeout(openTutorial, 650)
})

watch(
  () => campaignStore.hasActiveCampaign,
  (hasActiveCampaign) => {
    if (!hasActiveCampaign || open.value || localStorage.getItem(STORAGE_KEY) === '1') return

    // Campaign selection updates the store before its navigation finishes.
    // Wait until that navigation has settled so the tutorial opens over the
    // campaign screen, not over the campaign selector.
    window.setTimeout(() => {
      if (router.currentRoute.value.path !== '/campaigns') {
        index.value = 0
        open.value = true
      }
    }, 250)
  },
)

watch(request, (value, previousValue) => {
  if (value !== previousValue) openTutorial()
})
</script>

<style scoped>
.onboarding-card {
  overflow: hidden;
  border: 1px solid rgba(var(--v-theme-primary), 0.45) !important;
}
.tutorial-illustration {
  display: grid;
  place-items: center;
  min-height: 150px;
  margin-bottom: 20px;
  border-radius: 14px;
  color: rgb(var(--v-theme-primary));
  background: linear-gradient(135deg, rgba(var(--v-theme-primary), 0.18), rgba(var(--v-theme-surface-variant), 0.3));
}
.tutorial-illustration--dashboard { background: linear-gradient(135deg, rgba(91, 150, 255, 0.22), rgba(var(--v-theme-primary), 0.12)); }
.tutorial-illustration--play { background: linear-gradient(135deg, rgba(76, 175, 80, 0.2), rgba(var(--v-theme-primary), 0.12)); }
.tutorial-illustration--encounters { background: linear-gradient(135deg, rgba(239, 83, 80, 0.2), rgba(var(--v-theme-primary), 0.12)); }
.tutorial-illustration--reference { background: linear-gradient(135deg, rgba(255, 193, 7, 0.2), rgba(var(--v-theme-primary), 0.12)); }
.tutorial-copy { max-width: 62ch; line-height: 1.55; }
.tutorial-points { background: transparent !important; padding: 0; }
.tutorial-copy,
.tutorial-points :deep(.v-list-item-title) { overflow-wrap: anywhere; white-space: normal; }
</style>
