<template>
  <v-app-bar border>
    <!-- Brand (inert — does not navigate) -->
    <v-app-bar-title class="brand-title">
      <div class="brand-link brand-link--inert">
        <span class="brand-name">Dungeon Deck</span>
        <v-chip size="x-small" variant="outlined" class="ml-2">v1</v-chip>
      </div>
    </v-app-bar-title>

    <v-divider vertical class="mx-3 my-2 header-divider" />

    <!-- Active campaign selector -->
    <v-btn
      v-if="activeCampaignName"
      variant="tonal"
      color="primary"
      prepend-icon="mdi-map"
      append-icon="mdi-chevron-down"
      class="campaign-btn"
      @click="navigateTo('/campaigns')"
    >
      <span class="campaign-btn__name">{{ activeCampaignName }}</span>
    </v-btn>
    <v-btn
      v-else
      variant="text"
      prepend-icon="mdi-map-outline"
      append-icon="mdi-chevron-down"
      class="campaign-btn campaign-btn--empty"
      @click="navigateTo('/campaigns')"
    >
      {{ $t('nav.chooseCampaign') }}
    </v-btn>

    <v-spacer />

    <!-- Session controls -->
    <ClientOnly>
      <template v-if="activeCampaignName">
        <v-btn
          v-if="!sessionTimer.isActive.value"
          size="small"
          variant="outlined"
          color="success"
          prepend-icon="mdi-play-circle-outline"
          class="session-start-btn mr-2"
          @click="handleStartSession"
        >{{ $t('sessions.startSession') }}</v-btn>
        <div v-else class="session-active-row mr-2">
          <v-btn
            :icon="sessionTimer.isPaused.value ? 'mdi-play-circle' : 'mdi-pause-circle'"
            size="small"
            :variant="sessionTimer.isPaused.value ? 'tonal' : 'text'"
            :color="sessionTimer.isPaused.value ? 'success' : 'default'"
            :title="sessionTimer.isPaused.value ? $t('sessions.resume') : $t('sessions.pause')"
            @click="sessionTimer.isPaused.value ? handleResumeSession() : handlePauseSession()"
          />
          <div
            class="session-timer-display"
            :class="{ 'session-timer-display--paused': sessionTimer.isPaused.value }"
          >{{ sessionTimer.formatted.value }}</div>
          <v-btn
            icon="mdi-stop-circle"
            size="small"
            variant="tonal"
            color="error"
            :title="$t('boards.endSession')"
            @click="handleStopSession"
          />
        </div>
      </template>
    </ClientOnly>

    <!-- Search -->
    <v-btn
      icon="mdi-magnify"
      variant="text"
      :title="$t('search.open')"
      :aria-label="$t('search.open')"
      class="ml-1"
      @click="$emit('search-click')"
    />

  </v-app-bar>
</template>

<script setup lang="ts">
defineEmits<{
  'search-click': []
}>()

interface Props { activeCampaignName?: string | null }
defineProps<Props>()

const sessionTimer = useSessionTimer()

function handleStartSession() {
  sessionTimer.start()
}

function handlePauseSession() {
  sessionTimer.pause()
}

function handleResumeSession() {
  sessionTimer.resume()
}

function handleStopSession() {
  sessionTimer.stop()
}
</script>

<style scoped>
.brand-title {
  flex: 0 0 auto;
  min-width: 0;
}
.brand-link {
  display: flex;
  align-items: center;
  color: inherit;
  text-decoration: none;
  white-space: nowrap;
}
.brand-link--inert {
  cursor: default;
  user-select: none;
}
.session-start-btn {
  font-size: 0.8rem;
  font-weight: 500;
}
.session-active-row {
  display: flex;
  align-items: center;
  gap: 4px;
  background: rgba(var(--v-theme-surface), 0.6);
  border: 1px solid rgba(var(--v-border-color), 0.3);
  border-radius: 8px;
  padding: 2px 4px;
}
.session-timer-display {
  font-family: 'Cinzel', Georgia, serif;
  font-size: 0.95rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.08em;
  color: var(--dm-accent);
  min-width: 3.6rem;
  text-align: center;
  padding: 0 4px;
  transition: opacity 0.3s;
}
.session-timer-display--paused {
  opacity: 0.45;
}
.brand-name {
  font-size: 0.95rem;
  font-weight: 600;
  letter-spacing: 0.01em;
}
.header-divider {
  opacity: 0.3;
}
.campaign-btn {
  max-width: 26vw;
  font-weight: 500;
}
.campaign-btn__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 20vw;
}
.campaign-btn--empty {
  opacity: 0.6;
}
</style>
