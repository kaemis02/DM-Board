<template>
  <div v-if="workspace.openBoards.length > 0" class="workspace-bar">
    <!-- Left: open board tabs -->
    <div class="wb-tabs">
      <div
        v-for="board in workspace.openBoards"
        :key="board.id"
        class="wb-tab"
        :class="{ 'wb-tab--active': workspace.activeBoardId === board.id }"
        :title="board.name"
        @click="navigateTo(`/dashboard/${board.id}`)"
      >
        <v-icon size="12" class="wb-tab-icon">mdi-view-dashboard-outline</v-icon>
        <span class="wb-tab-name">{{ board.name }}</span>
        <v-btn
          icon="mdi-close"
          size="x-small"
          variant="text"
          density="compact"
          class="wb-tab-close"
          @click.stop="closeBoard(board.id)"
        />
      </div>
    </div>

    <!-- Center: save state (only when there's an active board) -->
    <div class="wb-center">
      <span v-if="workspace.boardSaveState" :class="['wb-save', workspace.boardSaveState]">
        <v-icon
          size="11"
          :icon="workspace.boardSaveState === 'saved'
            ? 'mdi-check-circle-outline'
            : workspace.boardSaveState === 'saving'
              ? 'mdi-loading mdi-spin'
              : 'mdi-alert-circle-outline'"
        />
        {{ $t(`boards.${workspace.boardSaveState}`) }}
      </span>
    </div>

    <!-- Right: placeholder for mini player (actual player uses fixed positioning) -->
    <div class="wb-right" />
  </div>
</template>

<script setup lang="ts">
import { useWorkspaceStore } from '~/stores/workspace'

const workspace = useWorkspaceStore()

function closeBoard(id: string) {
  const wasActive = workspace.activeBoardId === id
  workspace.closeBoard(id)
  if (wasActive && workspace.activeBoardId) {
    navigateTo(`/dashboard/${workspace.activeBoardId}`)
  }
  else if (wasActive) {
    navigateTo('/dashboard')
  }
}
</script>

<style scoped>
.workspace-bar {
  position: fixed;
  bottom: 0;
  left: var(--dm-nav-width, 0px);
  transition: left 0.2s ease;
  right: 0;
  height: 32px;
  display: flex;
  align-items: center;
  background: rgb(var(--v-theme-surface));
  border-top: 1px solid rgba(var(--v-border-color), 0.2);
  z-index: 100;
  padding: 0 8px;
  gap: 8px;
}

.wb-tabs {
  display: flex;
  align-items: center;
  gap: 2px;
  flex: 1;
  overflow: hidden;
}

.wb-tab {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 2px 6px 2px 8px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 11px;
  max-width: 160px;
  color: rgba(var(--v-theme-on-surface), 0.6);
  transition: background 0.15s;
  white-space: nowrap;
}

.wb-tab:hover {
  background: rgba(var(--v-theme-on-surface), 0.06);
  color: rgb(var(--v-theme-on-surface));
}

.wb-tab--active {
  background: rgba(var(--v-theme-primary), 0.12);
  color: rgb(var(--v-theme-primary));
}

.wb-tab-icon {
  flex-shrink: 0;
  opacity: 0.7;
}

.wb-tab-name {
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 1;
}

.wb-tab-close {
  flex-shrink: 0;
  opacity: 0;
  transition: opacity 0.1s;
}

.wb-tab:hover .wb-tab-close,
.wb-tab--active .wb-tab-close {
  opacity: 0.7;
}

.wb-center {
  display: flex;
  align-items: center;
  min-width: 100px;
  justify-content: center;
}

.wb-save {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  opacity: 0.7;
}

.wb-save.saved { color: rgb(var(--v-theme-success)); }
.wb-save.saving { color: rgba(var(--v-theme-on-surface), 0.5); }
.wb-save.saveFailed { color: rgb(var(--v-theme-error)); }

.wb-right {
  min-width: 80px;
}
</style>
