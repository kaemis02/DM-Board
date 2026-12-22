<template>
  <div v-if="board" class="board-page">
    <!-- ── Top toolbar ─────────────────────────────────── -->
    <div class="board-toolbar">
      <div class="tb-group tb-left">
        <v-btn icon="mdi-arrow-left" variant="text" density="compact" size="small" :title="$t('boards.title')" to="/dashboard" />
        <v-btn
          :icon="sidebarOpen ? 'mdi-view-list' : 'mdi-view-list-outline'"
          variant="text"
          density="compact"
          size="small"
          :color="sidebarOpen ? 'primary' : ''"
          :title="$t('boards.boardContent')"
          @click="sidebarOpen = !sidebarOpen"
        />
        <span class="board-title">{{ board.name }}</span>
      </div>

      <div class="tb-group tb-right">
        <v-btn v-if="viewerPanic" size="small" color="warning" density="compact" @click="toggleViewerPanic">{{ $t('viewer.resume') }}</v-btn>
        <v-btn
          size="small"
          variant="tonal"
          density="compact"
          prepend-icon="mdi-share-variant"
          :disabled="viewerBusy"
          :title="$t('viewer.shareContentHint')"
          @click="openViewerWindow"
        >{{ $t('viewer.shareContent') }}</v-btn>
        <v-btn
          size="small"
          :variant="viewerMode ? 'flat' : 'text'"
          :color="viewerMode ? 'primary' : ''"
          density="compact"
          prepend-icon="mdi-map"
          :title="$t('viewer.viewerModeHint')"
          @click="viewerMode = !viewerMode"
        >{{ $t('viewer.viewerMode') }}</v-btn>
        <v-btn
          icon="mdi-cog-outline"
          variant="text"
          density="compact"
          :color="settingsOpen ? 'primary' : ''"
          :title="$t('boards.settings')"
          @click="settingsOpen = !settingsOpen"
        />
      </div>
    </div>

    <v-alert v-if="error" type="error" density="compact" closable class="board-alert" @click:close="error = ''">{{ error }}</v-alert>

    <!-- ── Main: sidebar + canvas + inspector ─────────── -->
    <div class="board-main">

      <!-- Left sidebar: tile list -->
      <Transition name="sidebar-slide">
        <aside v-if="sidebarOpen" class="board-sidebar">
          <div class="sidebar-head">
            <span class="sidebar-title">{{ $t('boards.boardContent') }}</span>
            <div class="d-flex align-center ga-1"><span class="sidebar-count">{{ tiles.length }}</span><button class="sidebar-toggle" :title="$t('boards.collapse')" @click="sidebarOpen = false"><v-icon size="13">mdi-chevron-left</v-icon></button></div>
          </div>
          <div class="sidebar-list">
            <!-- Non-fog tiles -->
            <div
              v-for="tile in sidebarNonFogTiles"
              :key="tile.uuid"
              class="sidebar-item"
              :class="{ 'sidebar-item--active': selected.includes(tile.uuid), 'sidebar-item--drag-over': sidebarDragOver === tile.uuid }"
              :title="$t('boards.tiles')"
              draggable="true"
              @click="focusTile(tile, $event)"
              @dragstart.stop="startSidebarDrag(tile.uuid)"
              @dragover.prevent="sidebarDragOver = tile.uuid"
              @dragleave="sidebarDragOver = null"
              @drop.prevent="dropSidebarItem(tile.uuid)"
              @dragend="endSidebarDrag()"
            >
              <v-icon size="16" class="sidebar-drag-handle" aria-hidden="true">mdi-drag-vertical</v-icon>
              <v-icon size="14" class="sidebar-icon">{{ tileIcon(tile) }}</v-icon>
              <span class="sidebar-name">{{ tileName(tile) }}</span>
              <v-icon v-if="viewerPolicies[tile.uuid]?.visible" size="11" class="sidebar-vis">mdi-eye-outline</v-icon>
            </div>
            <!-- Fog tiles: grouped as a single entry -->
            <div
              v-if="sidebarFogCount > 0"
              class="sidebar-item sidebar-item--fog"
              :class="{ 'sidebar-item--active': sidebarFogSelected }"
              :title="$t('boards.fog')"
              @click="selectAllFogTiles"
            >
              <v-icon size="16" class="sidebar-drag-handle" aria-hidden="true">mdi-drag-vertical</v-icon>
              <v-icon size="14" class="sidebar-icon">mdi-weather-fog</v-icon>
              <span class="sidebar-name">{{ $t('boards.fog') }} ({{ sidebarFogCount }})</span>
            </div>
            <div v-if="!tiles.length" class="sidebar-empty">{{ $t('boards.empty') }}</div>
          </div>
        </aside>
      </Transition>

      <div
        ref="viewport"
        :class="['board-viewport', toolMode === 'fog-paint' ? 'fog-cursor-paint' : toolMode === 'fog-erase' ? 'fog-cursor-erase' : toolMode === 'select' ? 'mode-select' : '']"
        :style="viewportBgStyle"
        tabindex="0"
        @pointerdown="startPan"
        @pointermove="pointerMove"
        @pointerup="pointerEnd"
        @pointercancel="pointerEnd"
        @wheel.prevent="wheelZoom"
        @pointerleave="clearFogPreview"
        @contextmenu.prevent="onViewportContextMenu"
      >
        <div class="board-plane" :style="planeStyle" @pointerdown.self="onCanvasBgDown">
          <img v-if="viewerMode && board.backgroundAssetId" class="board-plane-bg" :src="assetUrl(board.backgroundAssetId)" draggable="false" alt="" />
          <div v-if="viewerMode && gridMode !== 'off'" class="board-plane-grid" :class="`board-plane-grid--${gridMode}`" aria-hidden="true" />
          <div
            v-for="tile in visibleTiles"
            :key="tile.uuid"
            class="board-tile"
            :class="tileClasses(tile)"
            :style="tileStyle(tile)"
            @pointerdown.stop="startTile($event, tile)"
            @contextmenu.prevent.stop="showTileContextMenu($event, tile)"
            @click.stop="tile.kind === 'pdf' ? openPdfInWindow(tile) : undefined"
          >
            <!-- Drag grip -->
            <div
              v-if="selected.includes(tile.uuid) && !tile.locked"
              class="tile-grip"
              :aria-label="$t('boards.moveTile')"
              @pointerdown.stop="startTile($event, tile)"
            >
              <svg width="10" height="16" viewBox="0 0 10 16" fill="currentColor">
                <circle cx="2" cy="2" r="1.5" /><circle cx="8" cy="2" r="1.5" />
                <circle cx="2" cy="8" r="1.5" /><circle cx="8" cy="8" r="1.5" />
                <circle cx="2" cy="14" r="1.5" /><circle cx="8" cy="14" r="1.5" />
              </svg>
            </div>

            <!-- Content by kind -->
            <template v-if="tile.kind === 'markdown'">
              <textarea
                v-if="selected.length === 1 && selected[0] === tile.uuid"
                v-model="tile.data.markdown"
                class="tile-textarea"
                :placeholder="$t('boards.textPlaceholder')"
                :aria-label="$t('boards.text')"
                @pointerdown="textareaPointer"
                @focus="beginTextEdit"
                @blur="finishTextEdit"
                @input="textChanged"
              />
              <div v-else-if="!tile.data.markdown" class="tile-empty">{{ $t('boards.textPlaceholder') }}</div>
              <div v-else class="tile-preview">
                <MdPreview :model-value="tile.data.markdown" theme="dark" />
              </div>
            </template>

            <template v-else-if="tile.kind === 'image'">
              <img :src="assetUrl(tile.data.assetId)" :alt="$t('boards.image')" draggable="false" />
              <div v-if="tile.data.fogEnabled" class="tile-fog-overlay" />
            </template>

            <template v-else-if="tile.kind === 'label'">
              <div class="tile-label-wrap" :style="tile.data.labelColor ? { background: tile.data.labelColor + '22', borderColor: tile.data.labelColor } : {}">
                <input
                  v-if="selected.length === 1 && selected[0] === tile.uuid"
                  :value="tile.data.label"
                  class="tile-label-input"
                  :placeholder="$t('boards.labelPlaceholder')"
                  @pointerdown="textareaPointer"
                  @focus="beginTextEdit"
                  @blur="finishTextEdit"
                  @input="e => { tile.data.label = (e.target as HTMLInputElement).value; textChanged() }"
                />
                <span v-else class="tile-label-text">{{ tile.data.label || $t('boards.labelPlaceholder') }}</span>
              </div>
            </template>

            <template v-else-if="tile.kind === 'web'">
              <div class="tile-web-wrap" @click.stop="tile.data.url ? navigateTo(String(tile.data.url), { external: true, open: { target: '_blank' } }) : null">
                <v-icon size="20" class="tile-web-icon">mdi-web</v-icon>
                <div class="tile-web-body">
                  <input
                    v-if="selected.length === 1 && selected[0] === tile.uuid"
                    :value="tile.data.webTitle"
                    class="tile-web-title-input"
                    :placeholder="$t('boards.webTitlePlaceholder')"
                    @pointerdown.stop
                    @focus="beginTextEdit"
                    @blur="finishTextEdit"
                    @input="e => { tile.data.webTitle = (e.target as HTMLInputElement).value; textChanged() }"
                  />
                  <span v-else class="tile-web-title">{{ tile.data.webTitle || tile.data.url || $t('boards.urlPlaceholder') }}</span>
                  <input
                    v-if="selected.length === 1 && selected[0] === tile.uuid"
                    :value="tile.data.url"
                    class="tile-web-url-input"
                    :placeholder="$t('boards.urlPlaceholder')"
                    @pointerdown.stop
                    @focus="beginTextEdit"
                    @blur="finishTextEdit"
                    @input="e => { tile.data.url = (e.target as HTMLInputElement).value; textChanged() }"
                  />
                  <span v-else class="tile-web-url">{{ tile.data.url || '' }}</span>
                </div>
                <v-icon size="13" class="tile-web-open">mdi-open-in-new</v-icon>
              </div>
            </template>

            <template v-else-if="tile.kind === 'zone'">
              <div
                class="tile-zone-wrap"
                :style="tile.data.zoneColor ? { borderColor: tile.data.zoneColor, background: tile.data.zoneColor + '55' } : {}"
              >
                <input
                  v-if="selected.length === 1 && selected[0] === tile.uuid"
                  :value="tile.data.zoneLabel"
                  class="tile-zone-input"
                  :placeholder="$t('boards.zonePlaceholder')"
                  @pointerdown="textareaPointer"
                  @focus="beginTextEdit"
                  @blur="finishTextEdit"
                  @input="e => { tile.data.zoneLabel = (e.target as HTMLInputElement).value; textChanged() }"
                />
                <span v-else-if="tile.data.zoneLabel" class="tile-zone-label">{{ tile.data.zoneLabel }}</span>
              </div>
            </template>

            <template v-else-if="tile.kind === 'fog'">
              <div class="tile-fog-wrap" />
            </template>

            <template v-else-if="tile.kind === 'pdf'">
              <div class="tile-pdf-wrap" @click.stop="openPdfInWindow(tile)">
                <v-icon size="32" class="tile-pdf-icon">mdi-file-pdf-box</v-icon>
                <span class="tile-pdf-title">{{ tile.data.pdfTitle || $t('boards.pdf') }}</span>
                <v-icon size="13" class="tile-entity-open">mdi-open-in-app</v-icon>
              </div>
            </template>

            <template v-else-if="BOARD_ENTITY_TILE_KINDS.includes(tile.kind as any)">
              <!-- Collapse/expand toggle (shown on hover when selected) -->
              <button
                v-if="selected.includes(tile.uuid)"
                class="tile-entity-collapse-btn"
                :title="tile.data.entityCollapsed ? $t('boards.expand') : $t('boards.collapse')"
                @pointerdown.stop
                @click.stop="toggleEntityCollapsed(tile)"
              >
                <v-icon size="12">{{ tile.data.entityCollapsed ? 'mdi-arrow-expand' : 'mdi-arrow-collapse' }}</v-icon>
              </button>
              <!-- COLLAPSED: circle avatar mode -->
              <div v-if="tile.data.entityCollapsed" class="tile-entity-collapsed" @click.stop="openEntityInWindow(tile)">
                <div class="tile-entity-circle">
                  <img v-if="tile.data.entityImageKey" class="tile-entity-circle-img" :src="`/uploads/${tile.data.entityImageKey}`" alt="" draggable="false" />
                  <v-icon v-else class="tile-entity-circle-icon" size="32">{{ tileIcon(tile) }}</v-icon>
                </div>
                <div class="tile-entity-circle-name">{{ tile.data.entityName }}</div>
              </div>
              <!-- EXPANDED: full card -->
              <div v-else class="tile-entity-wrap" @click.stop="openEntityInWindow(tile)">
                <!-- Header: kind badge + open icon -->
                <div class="tile-entity-header">
                  <v-icon size="13" class="tile-entity-icon">{{ tileIcon(tile) }}</v-icon>
                  <span class="tile-entity-kind">{{ $t(`boards.${tile.kind}`) }}</span>
                  <button type="button" class="tile-entity-open-button" :title="$t('boards.openInWindow')" :aria-label="$t('boards.openInWindow')" @pointerdown.stop @click.stop="openEntityInWindow(tile)">
                    <v-icon size="15">mdi-open-in-app</v-icon>
                  </button>
                </div>
                <!-- Body: image left + name/desc right -->
                <div class="tile-entity-body">
                  <img
                    v-if="tile.data.entityImageKey"
                    class="tile-entity-avatar"
                    :src="`/uploads/${tile.data.entityImageKey}`"
                    alt=""
                    draggable="false"
                  />
                  <div class="tile-entity-info">
                    <div class="tile-entity-name">{{ tile.data.entityName || $t('boards.unknownEntity') }}</div>
                    <div class="tile-entity-desc">{{ entityPreviewText(tile) }}</div>
                    <div v-if="tile.data.entityHp != null && tile.data.entityMaxHp != null" class="tile-entity-hp mt-1">
                      <v-progress-linear
                        :model-value="tile.data.entityMaxHp > 0 ? (tile.data.entityHp / tile.data.entityMaxHp) * 100 : 0"
                        :color="tile.data.entityHp / (tile.data.entityMaxHp || 1) > 0.5 ? 'success' : tile.data.entityHp / (tile.data.entityMaxHp || 1) > 0.25 ? 'warning' : 'error'"
                        height="5"
                        rounded
                      />
                      <span class="tile-entity-hp-text">{{ tile.data.entityHp }} / {{ tile.data.entityMaxHp }}</span>
                    </div>
                  </div>
                </div>
                <!-- Footer: GM only badge -->
                <div v-if="(tile as any).visibility === 'gm_only'" class="tile-entity-footer">
                  <span class="tile-entity-badge">{{ $t('viewer.gmOnly') }}</span>
                </div>
              </div>
            </template>

            <template v-else-if="tile.kind === 'dice'">
              <DashboardDice :roll="lastDiceRoll || tile.data.diceHistory?.at(-1) || null" />
            </template>

            <!-- Resize handle -->
            <button
              v-if="selected.includes(tile.uuid) && !tile.locked"
              class="tile-resize"
              :aria-label="$t('boards.resize')"
              @pointerdown.stop="startResize($event, tile)"
            />
          </div>
        </div>

        <!-- Selection toolbar (floats above selected tiles, hides while dragging) -->
        <div
          v-if="selToolbarStyle && !isGesturing"
          class="selection-toolbar"
          :style="selToolbarStyle"
          @pointerdown.stop
        >
          <button class="sel-tb-btn" :title="$t('boards.duplicate')" @click.stop="duplicateSelection"><v-icon size="14">mdi-content-copy</v-icon></button>
          <button class="sel-tb-btn" :title="selectedTile?.locked ? $t('boards.unlock') : $t('boards.lock')" @click.stop="toggleLock"><v-icon size="14">{{ selectedTile?.locked ? 'mdi-lock-open-variant-outline' : 'mdi-lock-outline' }}</v-icon></button>
          <div class="sel-tb-sep" />
          <button class="sel-tb-btn" :title="$t('boards.forward')" @click.stop="bringOneForward"><v-icon size="14">mdi-arrange-bring-forward</v-icon></button>
          <button class="sel-tb-btn" :title="$t('boards.backward')" @click.stop="sendOneBackward"><v-icon size="14">mdi-arrange-send-backward</v-icon></button>
          <div class="sel-tb-sep" />
          <button class="sel-tb-btn sel-tb-danger" :title="$t('boards.trash')" @click.stop="deleteSelection"><v-icon size="14">mdi-delete-outline</v-icon></button>
        </div>

        <!-- Fog toolbar (floating, only in fog modes) -->
        <Transition name="fog-toolbar-fade">
          <div
            v-if="isFogMode"
            class="fog-toolbar"
            @pointerdown.stop
            @click.stop
          >
            <span class="fog-toolbar-title">
              <v-icon size="13" class="mr-1">mdi-weather-fog</v-icon>{{ $t('boards.fog') }}
            </span>
            <v-divider vertical class="mx-2" />

            <!-- Add / Erase toggle -->
            <v-btn-toggle
              :model-value="toolMode"
              mandatory
              density="compact"
              @update:model-value="toolMode = $event"
            >
              <v-btn value="fog-paint" size="small" :title="$t('boards.fogPaint')" color="warning">
                <v-icon size="14" class="mr-1">mdi-plus-circle-outline</v-icon>{{ $t('boards.fogPaint') }}
              </v-btn>
              <v-btn value="fog-erase" size="small" :title="$t('boards.fogErase')" color="error">
                <v-icon size="14" class="mr-1">mdi-eraser</v-icon>{{ $t('boards.fogErase') }}
              </v-btn>
            </v-btn-toggle>

            <v-divider vertical class="mx-2" />

            <!-- Shape selector -->
            <div class="fog-brush-label">{{ $t('boards.fogShapeBrush') }}:</div>
            <v-btn-toggle
              v-model="fogShape"
              mandatory
              density="compact"
            >
              <v-btn value="brush" size="small" icon="mdi-brush" :title="$t('boards.fogShapeBrush')" />
              <v-btn value="circle" size="small" icon="mdi-circle-outline" :title="$t('boards.fogShapeCircle')" />
              <v-btn value="square" size="small" icon="mdi-square-outline" :title="$t('boards.fogShapeSquare')" />
            </v-btn-toggle>

            <v-divider vertical class="mx-2" />

            <!-- Size control: unified slider for all shapes -->
            <div class="fog-brush-label">{{ $t('boards.fogShapeSize') }}:</div>
            <div class="fog-slider-wrap">
              <v-slider
                v-if="fogShape === 'brush'"
                v-model="fogBrushSize"
                min="1"
                max="20"
                step="1"
                density="compact"
                hide-details
                color="warning"
                class="fog-size-slider"
                thumb-label
                :thumb-size="16"
              />
              <v-slider
                v-else
                v-model="fogShapeSize"
                min="1"
                max="20"
                step="1"
                density="compact"
                hide-details
                color="warning"
                class="fog-size-slider"
                thumb-label
                :thumb-size="16"
              />
              <span class="fog-spin-val">{{ fogShape === 'brush' ? fogBrushSize : fogShapeSize }}</span>
            </div>

            <v-divider vertical class="mx-2" />

            <!-- GM preview toggle -->
            <v-btn
              :icon="fogGmPreview ? 'mdi-eye-outline' : 'mdi-eye-off-outline'"
              size="small"
              :variant="fogGmPreview ? 'tonal' : 'text'"
              :color="fogGmPreview ? 'warning' : ''"
              density="compact"
              :title="$t('boards.fogGmPreview')"
              @click="fogGmPreview = !fogGmPreview"
            />

            <v-btn
              size="small"
              variant="tonal"
              color="primary"
              density="compact"
              prepend-icon="mdi-weather-fog"
              :title="$t('boards.fogFillAll')"
              @click="fillAllFog"
            >
              {{ $t('boards.fogFillAll') }}
            </v-btn>
            <v-btn
              size="small"
              variant="tonal"
              color="error"
              density="compact"
              prepend-icon="mdi-delete-sweep-outline"
              :title="$t('boards.fogClearAll')"
              @click="clearAllFog"
            >
              {{ $t('boards.fogClearAll') }}
            </v-btn>

            <v-divider vertical class="mx-2" />

            <v-btn
              icon="mdi-close"
              size="small"
              variant="text"
              density="compact"
              :title="$t('common.close')"
              @click="toolMode = 'pan'"
            />
          </div>
        </Transition>

        <!-- Fog layer canvas: renders all fog cells (always visible when fog exists) -->
        <canvas
          ref="fogLayerCanvas"
          class="fog-layer-canvas"
          aria-hidden="true"
        />

        <!-- Fog brush preview canvas (shows brush shape while hovering) -->
        <canvas
          v-show="isFogMode"
          ref="fogPreviewCanvas"
          class="fog-preview-canvas"
          aria-hidden="true"
        />

        <!-- Minimap (inside viewport so position:absolute is relative to it) -->
        <div class="board-minimap" :class="{ 'is-collapsed': minimapCollapsed }" @pointerdown.stop>
          <div class="minimap-header">
            <span class="minimap-title">{{ board.name }}</span>
            <button class="minimap-toggle" :title="minimapCollapsed ? $t('boards.expand') : $t('boards.collapse')" @click="toggleMinimap">
              <v-icon size="12">{{ minimapCollapsed ? 'mdi-chevron-up' : 'mdi-chevron-down' }}</v-icon>
            </button>
          </div>
          <canvas v-show="!minimapCollapsed" ref="minimapCanvas" class="minimap-canvas" width="160" height="100" @click="minimapNavigate" />
        </div>
      </div>

      <!-- Inspector panel (right) -->
      <Transition name="inspector-slide">
        <aside v-if="settingsOpen" class="board-inspector" @focusin="beginSettings">
          <div class="inspector-head">
            <span class="inspector-title">{{ $t('boards.settings') }}</span>
            <v-btn icon="mdi-close" size="x-small" variant="text" @click="settingsOpen = false" />
          </div>

          <!-- Grid options -->
          <div class="inspector-block">
            <div class="inspector-section-title">
              <v-icon size="13" class="mr-1">mdi-grid</v-icon>{{ $t('boards.canvas') }}
            </div>
            <v-select
              v-model="gridMode"
              :items="[
                { title: $t('boards.gridOff'), value: 'off' },
                { title: $t('boards.gridDots'), value: 'dots' },
                { title: $t('boards.gridLines'), value: 'lines' },
              ]"
              density="compact"
              variant="outlined"
              hide-details
              :label="$t('boards.gridMode')"
              class="mb-2"
              @update:model-value="onGridModeChange"
            />
            <v-checkbox
              v-model="board.settings.grid.snap"
              density="compact"
              hide-details
              :label="$t('boards.snap')"
              color="primary"
              @update:model-value="change"
            />
          </div>

          <v-divider class="my-1" />

          <!-- Background options -->
          <div class="inspector-block">
            <div class="inspector-section-title">
              <v-icon size="13" class="mr-1">mdi-image-outline</v-icon>{{ $t('boards.background') }}
            </div>
            <div class="inspector-row">
              <span class="inspector-label">{{ $t('boards.color') }}</span>
              <input v-model="board.settings.background.color" type="color" class="inspector-color" @change="change" />
            </div>
            <div class="inspector-row inspector-bg-row">
              <v-btn
                variant="tonal"
                size="small"
                density="compact"
                prepend-icon="mdi-image-plus-outline"
                class="flex-1"
                @click="backgroundInput?.click()"
              >
                {{ board.backgroundAssetId ? $t('boards.changeBackground') : $t('boards.backgroundImage') }}
              </v-btn>
              <v-btn
                v-if="board.backgroundAssetId"
                icon="mdi-delete-outline"
                size="small"
                variant="text"
                density="compact"
                color="error"
                @click="removeBackground"
              />
            </div>
            <input ref="backgroundInput" type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden @change="uploadBackground" />
            <template v-if="board.backgroundAssetId">
              <div class="inspector-row">
                <span class="inspector-label">{{ $t('boards.opacity') }}</span>
                <span class="inspector-val">{{ Math.round((board.settings.background.opacity ?? 1) * 100) }}%</span>
              </div>
              <v-slider
                v-model="board.settings.background.opacity"
                min="0" max="1" step="0.05"
                density="compact"
                hide-details
                color="primary"
                class="px-1"
                @update:model-value="change"
              />
              <v-select
                v-model="board.settings.background.fit"
                :items="[{ title: 'Cover', value: 'cover' }, { title: 'Contain', value: 'contain' }, { title: 'Stretch', value: 'stretch' }]"
                density="compact"
                hide-details
                variant="outlined"
                :label="$t('boards.fit')"
                class="mt-2"
                @update:model-value="change"
              />
              <div class="inspector-row mt-1">
                <v-checkbox
                  v-model="board.settings.background.viewerVisible"
                  density="compact"
                  hide-details
                  :label="$t('viewer.shareBackground')"
                  color="primary"
                  @update:model-value="change"
                />
                <v-tooltip location="top" max-width="220" :text="$t('viewer.shareBackgroundHint')">
                  <template #activator="{ props }">
                    <v-icon v-bind="props" size="14" color="secondary" class="ml-1" style="cursor:help">mdi-information-outline</v-icon>
                  </template>
                </v-tooltip>
              </div>
            </template>
          </div>

        </aside>
      </Transition>
    </div>

    <!-- ── Bottom bar ─────────────────────────────────── -->
    <div class="board-bottombar">
      <!-- Tool buttons strip -->
      <div class="bb-tools">
        <v-btn
          :icon="'mdi-cursor-default-outline'"
          size="x-small"
          :variant="toolMode === 'select' ? 'tonal' : 'text'"
          :color="toolMode === 'select' ? 'primary' : ''"
          density="compact"
          :title="$t('boards.toolSelect')"
          @click="toolMode = 'select'"
        />
        <v-btn
          icon="mdi-hand-back-right-outline"
          size="x-small"
          :variant="toolMode === 'pan' ? 'tonal' : 'text'"
          :color="toolMode === 'pan' ? 'primary' : ''"
          density="compact"
          :title="$t('boards.toolPan')"
          @click="toolMode = 'pan'"
        />
        <div class="bb-sep" />
        <v-btn
          prepend-icon="mdi-weather-fog"
          size="x-small"
          :variant="isFogMode ? 'tonal' : 'text'"
          :color="isFogMode ? 'warning' : ''"
          density="compact"
          :title="$t('boards.editFog')"
          @click="toggleFogMode"
        >{{ $t('boards.editFog') }}</v-btn>
        <span v-if="isFogMode" class="fog-active-badge">
          <v-icon size="10">mdi-circle</v-icon>{{ $t('boards.fogActive') }}
        </span>
        <div class="bb-sep" />
        <v-btn icon="mdi-text" size="x-small" variant="text" density="compact" :title="$t('boards.addText')" @click="addToolTile('text')" />
        <v-btn icon="mdi-label-outline" size="x-small" variant="text" density="compact" :title="$t('boards.addLabel')" @click="addToolTile('label')" />
        <v-btn icon="mdi-image-plus-outline" size="x-small" variant="text" density="compact" :title="$t('boards.addImage')" @click="imageInput?.click()" />
        <v-btn icon="mdi-link-box-outline" size="x-small" variant="text" density="compact" :title="$t('boards.addEntityTile')" @click="openEntityPicker()" />
        <v-btn icon="mdi-rectangle-outline" size="x-small" variant="text" density="compact" :title="$t('boards.addZone')" @click="addToolTile('zone')" />
        <v-btn icon="mdi-file-pdf-box" size="x-small" variant="text" density="compact" :title="$t('boards.addPdf')" @click="openPdfPicker()" />
        <v-btn icon="mdi-web" size="x-small" variant="text" density="compact" :title="$t('boards.addWeb')" @click="addToolTile('web')" />
      </div>

      <div class="bb-left">
        <span :class="['save-pill', saveState]">
          <v-icon size="12" :icon="saveState === 'saved' ? 'mdi-check-circle-outline' : saveState === 'saving' ? 'mdi-loading mdi-spin' : 'mdi-alert-circle-outline'" />
          {{ $t(`boards.${saveState}`) }}
        </span>
        <v-btn v-if="saveState === 'saveFailed'" size="x-small" variant="tonal" density="compact" @click="saveNow">{{ $t('boards.retry') }}</v-btn>
        <div class="bb-sep" />
        <v-btn icon="mdi-undo" size="x-small" variant="text" density="compact" :disabled="!history.length" :title="$t('boards.undo')" @click="undo" />
        <v-btn icon="mdi-redo" size="x-small" variant="text" density="compact" :disabled="!future.length" :title="$t('boards.redo')" @click="redo" />
      </div>

      <div class="bb-center">
        <v-btn icon="mdi-minus" size="x-small" variant="text" density="compact" @click="zoomBy(0.8)" />
        <span class="zoom-pct">{{ Math.round(view.zoom * 100) }}%</span>
        <v-btn icon="mdi-plus" size="x-small" variant="text" density="compact" @click="zoomBy(1.25)" />
        <div class="bb-sep" />
        <v-btn icon="mdi-fit-to-screen-outline" size="x-small" variant="text" density="compact" :title="$t('boards.fit')" @click="fitContent()" />
        <v-btn icon="mdi-image-filter-center-focus" size="x-small" variant="text" density="compact" :title="$t('boards.center')" @click="center" />
        <v-btn
          :icon="gridMode === 'off' ? 'mdi-grid-off' : gridMode === 'lines' ? 'mdi-grid' : 'mdi-dots-grid'"
          size="x-small"
          variant="text"
          density="compact"
          :color="gridMode !== 'off' ? 'primary' : ''"
          :title="$t('boards.gridMode')"
          @click="toggleGrid"
        />
      </div>

      <div class="bb-right" />
    </div>

    <!-- ── Context menu (Teleport to body) ───────────── -->
    <Teleport to="body">
      <div v-if="ctxMenu.show" class="ctx-scrim" @mousedown.prevent="hideCtxMenu" @contextmenu.prevent="hideCtxMenu" />
      <div v-if="ctxMenu.show" class="ctx-menu" :style="{ left: ctxMenu.x + 'px', top: ctxMenu.y + 'px' }">
        <!-- Canvas context menu (no tile) -->
        <template v-if="!ctxMenu.target">
          <!-- Group: Entity tiles (link existing + create) -->
          <div class="ctx-group-label">{{ $t('boards.ctxGroupEntities') }}</div>
          <button class="ctx-item" @click="ctxLinkCharacter"><v-icon size="14">mdi-account-group-outline</v-icon>{{ $t('boards.linkEntity.character') }}</button>
          <button class="ctx-item" @click="ctxLinkEntity('location')"><v-icon size="14">mdi-map-marker-outline</v-icon>{{ $t('boards.linkEntity.location') }}</button>
          <button class="ctx-item" @click="ctxLinkEntity('item')"><v-icon size="14">mdi-sword</v-icon>{{ $t('boards.linkEntity.item') }}</button>
          <button class="ctx-item" @click="ctxLinkEntityOther"><v-icon size="14">mdi-link-box-outline</v-icon>{{ $t('boards.linkEntity.other') }}</button>
          <!-- Group: Static content -->
          <div class="ctx-sep" />
          <div class="ctx-group-label">{{ $t('boards.ctxGroupContent') }}</div>
          <button class="ctx-item" @click="ctxAddText">
            <v-icon size="14">mdi-text</v-icon>{{ $t('boards.addText') }}
          </button>
          <button class="ctx-item" @click="ctxAddLabel">
            <v-icon size="14">mdi-label-outline</v-icon>{{ $t('boards.addLabel') }}
          </button>
          <button class="ctx-item" @click="ctxAddImage">
            <v-icon size="14">mdi-image-plus-outline</v-icon>{{ $t('boards.addImage') }}
          </button>
          <button class="ctx-item" @click="ctxLinkLibrary">
            <v-icon size="14">mdi-bookshelf</v-icon>{{ $t('boards.linkLibrary') }}
          </button>
          <button class="ctx-item" @click="ctxAddDiceTile()"><v-icon size="14">mdi-dice-d20</v-icon>{{ $t('boards.addDice') }}</button>
          <button class="ctx-item" @click="ctxAddWeb">
            <v-icon size="14">mdi-web</v-icon>{{ $t('boards.addWeb') }}
          </button>
          <button class="ctx-item" @click="ctxAddZone">
            <v-icon size="14">mdi-rectangle-outline</v-icon>{{ $t('boards.addZone') }}
          </button>
          <!-- Group: Canvas tools -->
          <div class="ctx-sep" />
          <div class="ctx-group-label">{{ $t('boards.ctxGroupTools') }}</div>
          <button class="ctx-item" :class="{ 'ctx-item--active': isFogMode }" @click="toggleFogMode(); hideCtxMenu()">
            <v-icon size="14">mdi-weather-fog</v-icon>{{ isFogMode ? $t('boards.fogExit') : $t('boards.editFog') }}
          </button>
          <button class="ctx-item" :class="{ 'ctx-item--active': zoomLocked }" @click="toggleZoomLock(); hideCtxMenu()">
            <v-icon size="14">{{ zoomLocked ? 'mdi-lock-open-outline' : 'mdi-lock-outline' }}</v-icon>
            {{ zoomLocked ? $t('boards.unlockZoom') : $t('boards.lockZoom') }}
          </button>
          <button v-if="clipboard.length" class="ctx-item" @click="ctxPaste">
            <v-icon size="14">mdi-content-paste</v-icon>{{ $t('boards.paste') }}
          </button>
          <button class="ctx-item" @click="center(); hideCtxMenu()">
            <v-icon size="14">mdi-image-filter-center-focus</v-icon>{{ $t('boards.center') }}
          </button>
          <button class="ctx-item" @click="fitContent(); hideCtxMenu()">
            <v-icon size="14">mdi-fit-to-screen-outline</v-icon>{{ $t('boards.fit') }}
          </button>
        </template>

        <!-- Tile context menu -->
        <template v-else>
          <div class="ctx-label">{{ ctxTile ? $t(`boards.${ctxTile.kind}`) : '' }}</div>
          <button class="ctx-item" @click="ctxDuplicate">
            <v-icon size="14">mdi-content-copy</v-icon>{{ $t('boards.duplicate') }}
          </button>
          <button class="ctx-item" @click="ctxToggleLock">
            <v-icon size="14">{{ ctxTile?.locked ? 'mdi-lock-open-variant-outline' : 'mdi-lock-outline' }}</v-icon>
            {{ ctxTile?.locked ? $t('boards.unlock') : $t('boards.lock') }}
          </button>
          <div class="ctx-sep" />
          <button class="ctx-item" @click="ctxTogglePlayerVisibility">
            <v-icon size="14">{{ viewerPolicies[ctxMenu.target!]?.visible ? 'mdi-eye-off-outline' : 'mdi-eye-outline' }}</v-icon>
            {{ viewerPolicies[ctxMenu.target!]?.visible ? $t('boards.hideFromPlayers') : $t('boards.showToPlayers') }}
          </button>
          <button v-if="ctxTile?.kind === 'image'" class="ctx-item" @click="ctxToggleFog">
            <v-icon size="14">mdi-weather-fog</v-icon>
            {{ ctxTile?.data.fogEnabled ? $t('boards.removeFog') : $t('boards.addFogOverlay') }}
          </button>
          <button v-if="ctxTile && BOARD_ENTITY_TILE_KINDS.includes(ctxTile.kind as any)" class="ctx-item" @click="openEntityInWindow(ctxTile!); hideCtxMenu()">
            <v-icon size="14">mdi-open-in-app</v-icon>{{ $t('boards.openInWindow') }}
          </button>
          <button v-if="ctxTile?.kind === 'pdf'" class="ctx-item" @click="openPdfInWindow(ctxTile!); hideCtxMenu()">
            <v-icon size="14">mdi-open-in-app</v-icon>{{ $t('boards.openInWindow') }}
          </button>
          <!-- Zone color picker -->
          <template v-if="ctxTile?.kind === 'zone'">
            <div class="ctx-sep" />
            <div class="ctx-style-row" style="padding: 4px 8px;">
              <span class="ctx-style-label">{{ $t('boards.zoneColor') }}</span>
              <input type="color" class="ctx-style-color"
                     :value="ctxTile?.data.zoneColor ?? '#6090d0'"
                     @input="e => ctxSetZoneColor((e.target as HTMLInputElement).value)"
              />
            </div>
          </template>
          <div class="ctx-sep" />
          <button class="ctx-item" @click="ctxBringForward">
            <v-icon size="14">mdi-arrange-bring-forward</v-icon>{{ $t('boards.forward') }}
          </button>
          <button class="ctx-item" @click="ctxSendBackward">
            <v-icon size="14">mdi-arrange-send-backward</v-icon>{{ $t('boards.backward') }}
          </button>
          <div class="ctx-sep" />
          <!-- Style controls -->
          <div class="ctx-style-section">
            <div class="ctx-style-row">
              <span class="ctx-style-label">{{ $t('boards.style.opacity') }}</span>
              <input
                type="range" min="0.1" max="1" step="0.05"
                class="ctx-style-slider"
                :value="ctxTile?.data.style?.opacity ?? 1"
                @input="e => ctxSetStyle('opacity', parseFloat((e.target as HTMLInputElement).value))"
              />
            </div>
            <div v-if="ctxTile && !['pdf', 'web', 'zone', 'fog'].includes(ctxTile.kind)" class="ctx-style-row">
              <span class="ctx-style-label">{{ $t('boards.style.fontSize') }}</span>
              <input
                type="number"
                min="8"
                max="512"
                class="ctx-style-fs-input"
                :value="ctxTile?.data.style?.fontSize ?? 14"
                @change="e => ctxSetStyle('fontSize', Math.max(8, Math.min(512, parseInt((e.target as HTMLInputElement).value, 10) || 14)))"
              >
            </div>
            <div v-if="ctxTile && ['markdown', 'label', 'zone'].includes(ctxTile.kind)" class="ctx-style-row">
              <span class="ctx-style-label">{{ $t('boards.style.textColor') }}</span>
              <input type="color" class="ctx-style-color"
                     :value="ctxTile?.data.style?.textColor ?? '#ffffff'"
                     @input="e => ctxSetStyle('textColor', (e.target as HTMLInputElement).value)"
              />
            </div>
            <div class="ctx-style-row ctx-style-toggles">
              <button class="ctx-style-toggle"
                      :class="{ active: ctxTile?.data.style?.bgEnabled ?? (ctxTile?.kind !== 'label') }"
                      @click="ctxToggleBg">
                <v-icon size="13">mdi-square</v-icon>{{ $t('boards.style.bg') }}
              </button>
              <button class="ctx-style-toggle"
                      :class="{ active: ctxTile?.data.style?.borderEnabled ?? true }"
                      @click="ctxToggleBorder">
                <v-icon size="13">mdi-square-outline</v-icon>{{ $t('boards.style.border') }}
              </button>
            </div>
          </div>
          <div class="ctx-sep" />
          <button class="ctx-item ctx-danger" @click="ctxDelete">
            <v-icon size="14">mdi-delete-outline</v-icon>{{ $t('boards.trash') }}
          </button>
        </template>
      </div>
    </Teleport>

    <!-- Hidden file inputs -->
    <input ref="imageInput" type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden @change="uploadImage" />
    <input ref="pdfInput" type="file" accept="application/pdf" hidden @change="uploadPdf" />

    <DashboardQuickCreateEntityDialog v-model="quickCreateOpen" :kind="quickCreateKind" :campaign-id="campaignId!" @created="onEntitySelected" />

    <!-- Entity tile select dialog -->
    <DashboardEntityTileSelectDialog
      v-model="entitySelectOpen"
      :initial-kind="entityPickerKind"
      :limit-kinds="entityPickerLimitKinds"
      @select="onEntitySelected"
      @create="onEntityPickerCreate"
    />

    <v-dialog v-model="libraryPickerOpen" max-width="560" scrollable>
      <v-card>
        <v-card-title class="d-flex align-center"><v-icon class="mr-2">mdi-bookshelf</v-icon>{{ $t('boards.linkLibrary') }}<v-spacer /><v-btn icon="mdi-close" variant="text" size="small" @click="libraryPickerOpen = false" /></v-card-title>
        <v-divider />
        <v-card-text>
          <v-progress-linear v-if="libraryLoading" indeterminate color="primary" />
          <v-list v-else density="compact">
            <v-list-item v-for="pdf in libraryPdfs" :key="pdf.id" :title="pdf.title" :subtitle="pdf.description || pdf.originalName" prepend-icon="mdi-file-pdf-box" @click="linkLibraryPdf(pdf)" />
            <v-list-item v-if="!libraryPdfs.length" class="text-medium-emphasis">{{ $t('library.empty') }}</v-list-item>
          </v-list>
        </v-card-text>
      </v-card>
    </v-dialog>

    <!-- ── Viewer dialog ──────────────────────────────── -->
    <v-dialog :model-value="viewerPreviewOpen" max-width="1000" @update:model-value="value => { if (!value) closeViewerPreview() }">
      <v-card :title="$t('viewer.preview')">
        <v-card-text>
          <p>{{ $t('viewer.visibleCount', { count: viewerVisibleCount }) }}</p>
          <p v-if="!viewerVisibleCount" class="viewer-warning">{{ $t('viewer.empty') }}</p>
          <p v-if="viewerOmitted" class="viewer-warning">{{ $t('viewer.omitted', { count: viewerOmitted }) }}</p>
          <p v-if="viewerBackgroundOmitted" class="viewer-warning">{{ $t('viewer.backgroundOmitted') }}</p>
          <p v-if="viewerBackgroundFailed" class="viewer-warning">{{ $t('viewer.backgroundFailed') }}</p>
          <p v-if="viewerBackgroundUnmasked" class="viewer-warning">{{ $t('viewer.backgroundUnmasked') }}</p>
          <p v-if="viewerSuspended" class="viewer-warning">{{ $t('viewer.suspended') }}</p>
          <p v-if="viewerError" class="viewer-warning">{{ $t('viewer.popupError') }}</p>
          <iframe v-if="viewerPreviewUrl" class="viewer-iframe" :src="viewerPreviewUrl" :title="$t('viewer.preview')" sandbox="allow-scripts allow-same-origin" referrerpolicy="no-referrer" />
        </v-card-text>
        <v-card-actions>
          <span class="viewer-connection">{{ $t(viewerConnected ? 'viewer.connected' : 'viewer.disconnected') }}</span>
          <v-spacer />
          <v-btn :disabled="!viewerConnected || viewerPanic || viewerSuspended" @click="sendViewerView">{{ $t('viewer.sendView') }}</v-btn>
          <v-btn color="primary" :disabled="viewerBusy || viewerSuspended" @click="openViewerWindow">{{ $t('viewer.open') }}</v-btn>
          <v-btn @click="closeViewerPreview">{{ $t('boards.cancel') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
  <v-alert v-else-if="error" type="error">{{ error }}</v-alert>
  <v-progress-linear v-else indeterminate />
</template>

<script setup lang="ts">
import { MdPreview } from 'md-editor-v3'
import 'md-editor-v3/lib/preview.css'
import { constrainBoardRect, boardSizeForViewport } from '~~/types/board-geometry'
import { type BoardTile, BOARD_ENTITY_TILE_KINDS, type BoardEntityTileKind } from '~~/types/board'
import type { ViewerPolicy } from '~~/types/viewer'
import { useWorkspaceStore } from '~/stores/workspace'

interface Settings { version: number, grid: { size: number, visible: boolean, snap: boolean }, background: { color: string, fit: 'cover' | 'contain' | 'stretch', opacity: number, viewerVisible?: boolean }, fog?: { cells: number[] } }
interface Board { name: string, folderId: number | null, order: number, width: number, height: number, settings: Settings, backgroundAssetId: number | null, boardType: string | null, archived: boolean }
interface RawBoard { name: string, folder_id: number | null, display_order: number, width: number, height: number, settings_json: string, background_asset_id: number | null, board_type: string | null, archived_at: string | null }
interface RawTile { uuid: string, kind: 'markdown' | 'image' | 'label' | 'web' | 'zone' | 'fog' | 'pdf' | 'npc' | 'location' | 'item' | 'lore' | 'encounter', x: number, y: number, width: number, height: number, z_index: number, locked: number, data_json: string, visibility: string, viewer_summary: string | null }
interface Asset { id: number, storage_key: string }
interface Response { board: RawBoard, tiles: RawTile[], assets: Asset[] }

const request = $fetch as (url: string, options?: Record<string, unknown>) => Promise<unknown>
const route = useRoute(), store = useCampaignStore(), { t, locale } = useI18n()
const workspaceStore = useWorkspaceStore()
const boardId = Number(route.params.id), campaignId = store.activeCampaignIdNumber
const base = `/api/campaigns/${campaignId}/dashboard`, url = `${base}/boards/${boardId}`
const board = ref<Board | null>(null), tiles = ref<BoardTile[]>([]), assets = ref<Asset[]>([]), selected = ref<string[]>([])
const viewport = ref<HTMLElement | null>(null), imageInput = ref<HTMLInputElement | null>(null), backgroundInput = ref<HTMLInputElement | null>(null), pdfInput = ref<HTMLInputElement | null>(null)
const settingsOpen = ref(false), sidebarOpen = ref(true), error = ref(''), saveState = ref<'saved' | 'saving' | 'saveFailed'>('saved')
const entitySelectOpen = ref(false)
const entityPickerKind = ref<string>('npc')
const entityPickerLimitKinds = ref<string[] | undefined>(undefined)
const quickCreateOpen = ref(false)
const quickCreateKind = ref<'npc' | 'location' | 'item'>('npc')
const libraryPickerOpen = ref(false), libraryLoading = ref(false)
interface LibraryPdfLink { id: number, assetId: number, title: string, description: string | null, originalName: string, storageKey: string }
const libraryPdfs = ref<LibraryPdfLink[]>([])
let entityPosition: { x: number, y: number } | undefined
let pdfPosition: { x: number, y: number } | undefined
const sessionActive = ref(false)
const sessionTimer = useSessionTimer()
const toolMode = ref<'select' | 'pan' | 'fog-paint' | 'fog-erase'>('pan')
const fogBrushSize = ref<number>(1)
const fogShape = ref<'brush' | 'square' | 'circle'>('brush')
const fogShapeSize = ref(3)
const fogGmPreview = ref(true)
const isFogMode = computed(() => toolMode.value === 'fog-paint' || toolMode.value === 'fog-erase')
function toggleFogMode() {
  if (isFogMode.value) {
    toolMode.value = 'pan'
    fogMousePos.value = null
    viewerMode.value = false
  }
  else {
    toolMode.value = 'fog-paint'
    viewerMode.value = true
  }
}
function clearFogPreview() { fogMousePos.value = null }
// Sidebar fog grouping — fog is now stored in settings, not as individual tiles
const sidebarNonFogTiles = computed(() => sortedTiles.value)
const sidebarFogCount = computed(() => {
  const cells = board.value?.settings.fog?.cells
  return cells ? cells.length / 2 : 0
})
const sidebarFogSelected = computed(() => false)
function selectAllFogTiles() { /* no-op: fog is now a canvas layer, not individual tiles */ }

// Fog cells helpers — stored as flat [col0, row0, col1, row1, ...] in settings
function getFogCells(): Set<string> {
  const arr = board.value?.settings?.fog?.cells
  if (!arr || arr.length < 2) return new Set()
  const set = new Set<string>()
  for (let i = 0; i + 1 < arr.length; i += 2) set.add(`${arr[i]},${arr[i + 1]}`)
  return set
}
let fogDrawPending = false
function scheduleFogDraw() {
  if (fogDrawPending) return
  fogDrawPending = true
  requestAnimationFrame(() => {
    fogDrawPending = false
    drawFogLayer()
  })
}
let _stripePattern: CanvasPattern | null = null
let _stripePatternZoom = -1

function setFogCells(set: Set<string>) {
  if (!board.value) return
  if (!board.value.settings.fog) board.value.settings.fog = { cells: [] }
  const arr: number[] = []
  for (const key of set) {
    const [c, r] = key.split(',').map(Number)
    arr.push(c!, r!)
  }
  board.value.settings.fog.cells = arr
  scheduleFogDraw()
  schedule()
}
function clearAllFog() {
  if (!board.value) return
  if (!board.value.settings.fog) board.value.settings.fog = { cells: [] }
  board.value.settings.fog.cells = []
  scheduleFogDraw()
  schedule()
}
function fillAllFog() {
  if (!board.value) return
  const gs = board.value.settings.grid.size || 20
  const cols = Math.ceil(board.value.width / gs)
  const rows = Math.ceil(board.value.height / gs)
  const arr: number[] = []
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { arr.push(c); arr.push(r) }
  if (!board.value.settings.fog) board.value.settings.fog = { cells: [] }
  board.value.settings.fog.cells = arr
  scheduleFogDraw()
  schedule()
}
const isEditMode = computed({
  get: () => toolMode.value === 'select' || toolMode.value === 'fog-paint' || toolMode.value === 'fog-erase',
  set: (v: boolean) => { toolMode.value = v ? 'select' : 'pan' },
})
const isFogPainting = ref(false)
const lastFogCell = ref<{ col: number, row: number } | null>(null)
let fogPaintBefore: string | null = null
// Live fog brush preview (canvas-based for performance)
const fogMousePos = ref<{ x: number, y: number } | null>(null)
const fogPreviewCanvas = ref<HTMLCanvasElement | null>(null)
const fogLayerCanvas = ref<HTMLCanvasElement | null>(null)

function syncCanvasSize(canvas: HTMLCanvasElement) {
  const w = canvas.offsetWidth || canvas.clientWidth || (viewport.value?.clientWidth ?? 800)
  const h = canvas.offsetHeight || canvas.clientHeight || (viewport.value?.clientHeight ?? 600)
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
}

function drawFogLayer() {
  const canvas = fogLayerCanvas.value
  if (!canvas || !board.value) return
  syncCanvasSize(canvas)
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  const cells = board.value.settings.fog?.cells
  if (!cells || cells.length < 2) return
  const gs = board.value.settings.grid.size || 20
  const cw = gs * view.zoom

  if (fogGmPreview.value) {
    // GM preview mode: draw semi-transparent fill with diagonal stripe pattern
    for (let i = 0; i + 1 < cells.length; i += 2) {
      const px = view.x + cells[i]! * gs * view.zoom
      const py = view.y + cells[i + 1]! * gs * view.zoom
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)'
      ctx.fillRect(px, py, cw + 0.5, cw + 0.5)
    }
    // Overlay diagonal stripe pattern for clear visual distinction (cached by zoom level)
    ctx.save()
    const stripeSize = Math.max(4, cw * 0.25)
    if (!_stripePattern || _stripePatternZoom !== view.zoom) {
      const stripePatternCanvas = document.createElement('canvas')
      stripePatternCanvas.width = stripeSize * 2
      stripePatternCanvas.height = stripeSize * 2
      const pc = stripePatternCanvas.getContext('2d')!
      pc.strokeStyle = 'rgba(255, 165, 0, 0.35)'
      pc.lineWidth = stripeSize * 0.5
      pc.beginPath()
      pc.moveTo(0, 0); pc.lineTo(stripeSize * 2, stripeSize * 2)
      pc.moveTo(-stripeSize, stripeSize); pc.lineTo(stripeSize, -stripeSize)
      pc.moveTo(stripeSize, stripeSize * 3); pc.lineTo(stripeSize * 3, stripeSize)
      pc.stroke()
      _stripePattern = ctx.createPattern(stripePatternCanvas, 'repeat')!
      _stripePatternZoom = view.zoom
    }
    ctx.fillStyle = _stripePattern
    for (let i = 0; i + 1 < cells.length; i += 2) {
      const px = view.x + cells[i]! * gs * view.zoom
      const py = view.y + cells[i + 1]! * gs * view.zoom
      ctx.fillRect(px, py, cw, cw)
    }
    ctx.restore()
  }
  else {
    // Solid dark fill matching what player sees
    ctx.fillStyle = 'rgba(0, 0, 0, 0.88)'
    for (let i = 0; i + 1 < cells.length; i += 2) {
      const px = view.x + cells[i]! * gs * view.zoom
      const py = view.y + cells[i + 1]! * gs * view.zoom
      ctx.fillRect(px, py, cw + 0.5, cw + 0.5)
    }
  }
}

function drawFogPreview() {
  const canvas = fogPreviewCanvas.value
  if (!canvas) return
  syncCanvasSize(canvas)
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  if (!isFogMode.value || !fogMousePos.value || !board.value) return
  const gs = board.value.settings.grid.size || 20
  const { x, y } = fogMousePos.value
  const col = Math.floor(x / gs)
  const row = Math.floor(y / gs)
  const isErase = toolMode.value === 'fog-erase'
  ctx.fillStyle = isErase ? 'rgba(255,80,80,0.30)' : 'rgba(255,165,0,0.30)'
  ctx.strokeStyle = isErase ? 'rgba(255,80,80,0.70)' : 'rgba(255,200,0,0.70)'
  ctx.lineWidth = 1.5
  const cells = getBrushCells()
  const cw = gs * view.zoom
  for (const { dr, dc } of cells) {
    const px = view.x + (col + dc) * gs * view.zoom
    const py = view.y + (row + dr) * gs * view.zoom
    ctx.fillRect(px, py, cw, cw)
    ctx.strokeRect(px + 0.5, py + 0.5, cw - 1, cw - 1)
  }
}

function getBrushCells(): Array<{ dr: number, dc: number }> {
  const cells: Array<{ dr: number, dc: number }> = []
  if (fogShape.value === 'brush') {
    const half = Math.floor(fogBrushSize.value / 2)
    for (let dr = -half; dr <= half; dr++)
      for (let dc = -half; dc <= half; dc++) cells.push({ dr, dc })
  }
  else if (fogShape.value === 'square') {
    const half = Math.floor(fogShapeSize.value / 2)
    for (let dr = -half; dr <= half; dr++)
      for (let dc = -half; dc <= half; dc++) cells.push({ dr, dc })
  }
  else if (fogShape.value === 'circle') {
    const r = Math.floor(fogShapeSize.value / 2)
    for (let dr = -r; dr <= r; dr++)
      for (let dc = -r; dc <= r; dc++)
        if (dr * dr + dc * dc <= r * r) cells.push({ dr, dc })
  }
  return cells
}

const view = reactive({ x: 50, y: 50, zoom: 0.6 })

watchEffect(() => {
  // Re-render fog preview when mouse or view changes
  fogMousePos.value
  fogShape.value
  fogBrushSize.value
  fogShapeSize.value
  toolMode.value
  view.x; view.y; view.zoom
  if (import.meta.client) requestAnimationFrame(drawFogPreview)
})

watchEffect(() => {
  // Re-render fog layer when cells, view, or preview mode changes
  board.value?.settings.fog?.cells
  view.x; view.y; view.zoom
  fogGmPreview.value
  // Reset stripe cache when zoom changes
  if (view.zoom !== _stripePatternZoom) _stripePattern = null
  if (import.meta.client) scheduleFogDraw()
})
const { open: openWindow } = useWindowManager()
const viewerPolicies = ref<Record<string, ViewerPolicy>>({})
const policyDraft = reactive({ visible: false, summary: '' })
const policySaving = ref(false), policyError = ref(false)
const history = ref<string[]>([]), future = ref<string[]>([])

// Context menu
const ctxMenu = reactive({ show: false, x: 0, y: 0, target: null as string | null, canvasX: 0, canvasY: 0 })
const ctxTile = computed(() => ctxMenu.target ? tiles.value.find(t => t.uuid === ctxMenu.target) ?? null : null)
const sortedTiles = computed(() => [...tiles.value].sort((a, b) => a.zIndex - b.zIndex))

// Viewport culling: only render tiles that overlap the visible area (board coordinates).
// Falls back to all tiles for small boards (<= 50 tiles) to avoid overhead.
const visibleTiles = computed(() => {
  if (!board.value || sortedTiles.value.length <= 50) return sortedTiles.value
  const vw = viewport.value?.clientWidth ?? (import.meta.client ? window.innerWidth : 1920)
  const vh = viewport.value?.clientHeight ?? (import.meta.client ? window.innerHeight : 1080)
  const margin = 300 // board-pixel buffer outside the viewport
  const left = -view.x / view.zoom - margin
  const top = -view.y / view.zoom - margin
  const right = (vw - view.x) / view.zoom + margin
  const bottom = (vh - view.y) / view.zoom + margin
  return sortedTiles.value.filter(t =>
    t.x + t.width > left && t.x < right
    && t.y + t.height > top && t.y < bottom,
  )
})

// Selection toolbar
const isGesturing = ref(false)
const selToolbarStyle = computed(() => {
  if (!selected.value.length || !board.value) return null
  const sel = tiles.value.filter(t => selected.value.includes(t.uuid))
  if (!sel.length) return null
  const minX = Math.min(...sel.map(t => t.x))
  const maxX = Math.max(...sel.map(t => t.x + t.width))
  const minY = Math.min(...sel.map(t => t.y))
  const cx = (minX + maxX) / 2 * view.zoom + view.x
  const ty = minY * view.zoom + view.y - 44
  return { left: `${cx}px`, top: `${Math.max(8, ty)}px`, transform: 'translateX(-50%)' }
})

// Sidebar drag-to-reorder
const sidebarDragUuid = ref<string | null>(null)
const sidebarDragOver = ref<string | null>(null)
function startSidebarDrag(uuid: string) {
  sidebarDragUuid.value = uuid
}
function endSidebarDrag() {
  sidebarDragUuid.value = null
  sidebarDragOver.value = null
}
function dropSidebarItem(targetUuid: string) {
  if (!sidebarDragUuid.value || sidebarDragUuid.value === targetUuid) {
    endSidebarDrag()
    return
  }
  const before = snapshot()
  const sorted = [...tiles.value].sort((a, b) => a.zIndex - b.zIndex)
  const fromIdx = sorted.findIndex(t => t.uuid === sidebarDragUuid.value)
  const toIdx = sorted.findIndex(t => t.uuid === targetUuid)
  if (fromIdx === -1 || toIdx === -1) {
    endSidebarDrag()
    return
  }
  const [moved] = sorted.splice(fromIdx, 1)
  sorted.splice(toIdx, 0, moved!)
  sorted.forEach((t, i) => {
    t.zIndex = i + 1
  })
  record(before)
  endSidebarDrag()
}
const selectedTile = computed(() => selected.value.length === 1 ? tiles.value.find(t => t.uuid === selected.value[0]) ?? null : null)

// Viewport dot-grid: fills entire viewport, aligned with the board grid

const {
  previewOpen: viewerPreviewOpen, previewUrl: viewerPreviewUrl, visibleCount: viewerVisibleCount,
  backgroundOmitted: viewerBackgroundOmitted, backgroundUnmasked: viewerBackgroundUnmasked, backgroundFailed: viewerBackgroundFailed, busy: viewerBusy, omitted: viewerOmitted,
  connected: viewerConnected, panic: viewerPanic, suspended: viewerSuspended, error: viewerError,
  openPreview: openViewerPreview, closePreview: closeViewerPreview, openViewer: openViewerWindow,
  sendView: sendViewerView, togglePanic: toggleViewerPanic, suspend: suspendViewer, resume: resumeViewer,
  broadcastDiceRoll: viewerBroadcastDiceRoll,
} = useViewerSession({ board, tiles, policies: viewerPolicies, assets, viewport, view, locale })

// Viewer Mode: anchors the board background to the board-plane transform
const { lastRoll: lastDiceRoll } = useDiceRollState()

watch(lastDiceRoll, (roll) => {
  if (!roll) return
  const before = snapshot()
  let changed = false
  for (const tile of tiles.value.filter(tile => tile.kind === 'dice')) {
    if (tile.data.diceHistory?.at(-1)?.ts === roll.ts) continue
    tile.data.diceHistory = [roll]
    changed = true
  }
  if (changed) record(before)
  viewerBroadcastDiceRoll(roll)
}, { deep: true })

const viewerMode = ref(false)
watch(viewerMode, (entering) => {
  if (entering) {
    view.zoom = getMinZoom()
    center()
  }
})

watch(() => selected.value.length === 1 ? selected.value[0] : undefined, (uuid) => {
  const policy = uuid ? viewerPolicies.value[uuid] : undefined
  policyDraft.visible = policy?.visible ?? false
  policyDraft.summary = policy?.summary ?? ''
  policyError.value = false
})

async function applyViewerPolicy() {
  const uuid = selected.value.length === 1 ? selected.value[0] : undefined
  if (!uuid || saveState.value !== 'saved' || policySaving.value) return
  policySaving.value = true
  policyError.value = false
  suspendViewer()
  try {
    const summary = policyDraft.summary.trim() || null
    const result = await request(url + '/visibility', { method: 'PUT', body: { uuid, visible: policyDraft.visible, summary } }) as ViewerPolicy
    viewerPolicies.value = { ...viewerPolicies.value, [uuid]: result }
    resumeViewer()
  }
  catch { policyError.value = true }
  finally { policySaving.value = false }
}

let timer: ReturnType<typeof setTimeout> | undefined
let pending = false, saving = false, lastSaved = ''
let gesture: { type: 'pan' | 'move' | 'resize', x: number, y: number, before: string, originals: BoardTile[], viewX: number, viewY: number, pointer: number } | null = null
let tileClickTarget: { tile: BoardTile, x: number, y: number } | null = null
let clipboard: BoardTile[] = []
let textBefore = ''
let settingsBefore = ''
const touches = new Map<number, { x: number, y: number }>()
let pinch: { distance: number, zoom: number, worldX: number, worldY: number } | null = null

function beginTextEdit() {
  textBefore = snapshot()
}
function finishTextEdit() {
  if (textBefore) record(textBefore)
  textBefore = ''
}
function newUuid() {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6]! & 15) | 64
  bytes[8] = (bytes[8]! & 63) | 128
  const hex = [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('')
  return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16) + '-' + hex.slice(16, 20) + '-' + hex.slice(20)
}
const snapshot = () => JSON.stringify({ board: board.value, tiles: tiles.value })
const assetUrl = (id?: number | null) => {
  const asset = assets.value.find(a => a.id === id)
  return asset ? `/uploads/${asset.storage_key}` : ''
}
// Viewport: background color + image fill the whole screen, grid dots scale with zoom/pan
const viewportBgStyle = computed(() => {
  const b = board.value
  if (!b) return { background: 'var(--dm-bg-base, #17151A)' }
  const bg = b.settings.background
  const bgColor = /^#[0-9a-f]{6}$/i.test(bg.color) && bg.color !== '#12121f' ? bg.color : '#17151A'
  const cell = 20 * view.zoom
  const ox = ((view.x % cell) + cell) % cell
  const oy = ((view.y % cell) + cell) % cell
  const mode = (b.settings.grid as any).style ?? (b.settings.grid.visible ? 'dots' : 'off')
  const layers: string[] = []
  const sizes: string[] = []
  const positions: string[] = []
  const repeats: string[] = []
  if (mode === 'dots') {
    layers.push('radial-gradient(circle, rgba(130,150,185,0.28) 1.5px, transparent 1.5px)')
    sizes.push(`${cell}px ${cell}px`)
    positions.push(`${ox}px ${oy}px`)
    repeats.push('repeat')
  }
  else if (mode === 'lines') {
    layers.push('linear-gradient(to right, rgba(130,150,185,0.18) 1px, transparent 1px)')
    layers.push('linear-gradient(to bottom, rgba(130,150,185,0.18) 1px, transparent 1px)')
    sizes.push(`${cell}px ${cell}px`, `${cell}px ${cell}px`)
    positions.push(`${ox}px ${oy}px`, `${ox}px ${oy}px`)
    repeats.push('repeat', 'repeat')
  }
  // In viewerMode the background is handled by the <img> inside board-plane (scales with the board);
  // skip the image here to avoid duplication.
  const imgSrc = viewerMode.value ? null : assetUrl(b.backgroundAssetId)
  if (imgSrc) {
    const alpha = Math.round((1 - (bg.opacity ?? 1)) * 255).toString(16).padStart(2, '0')
    layers.push(`linear-gradient(${bgColor}${alpha}, ${bgColor}${alpha})`)
    layers.push(`url("${imgSrc}")`)
    sizes.push('auto', bg.fit === 'stretch' ? '100% 100%' : (bg.fit || 'cover'))
    positions.push('center', 'center')
    repeats.push('no-repeat', 'no-repeat')
  }
  return {
    backgroundColor: bgColor,
    backgroundImage: layers.length ? layers.join(', ') : 'none',
    backgroundSize: sizes.join(', ') || undefined,
    backgroundPosition: positions.join(', ') || undefined,
    backgroundRepeat: repeats.join(', ') || undefined,
  }
})

// Board plane: transform only; background is on the viewport (fills full screen)
const planeStyle = computed(() => {
  const b = board.value
  if (!b) return {}
  return {
    width: `${b.width}px`,
    height: `${b.height}px`,
    transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`,
  }
})
function tileClasses(tile: BoardTile) {
  const bgDefault = tile.kind !== 'label'
  const borderDefault = true
  return {
    'selected': selected.value.includes(tile.uuid),
    'locked': tile.locked,
    [`kind-${tile.kind}`]: true,
    'tile-no-bg': !(tile.data.style?.bgEnabled ?? bgDefault),
    'tile-no-border': !(tile.data.style?.borderEnabled ?? borderDefault),
  }
}
function tileStyle(tile: BoardTile) {
  return {
    'left': `${tile.x}px`,
    'top': `${tile.y}px`,
    'width': `${tile.width}px`,
    'height': `${tile.height}px`,
    'zIndex': tile.zIndex,
    'opacity': tile.data.style?.opacity ?? 1,
    '--tile-font-size': tile.data.style?.fontSize ? `${tile.data.style.fontSize}px` : undefined,
    '--tile-text-color': tile.data.style?.textColor ?? undefined,
  }
}
function tileIcon(tile: BoardTile): string {
  switch (tile.kind) {
    case 'markdown': return 'mdi-text'
    case 'image': return 'mdi-image-outline'
    case 'label': return 'mdi-label-outline'
    case 'web': return 'mdi-web'
    case 'zone': return 'mdi-rectangle-outline'
    case 'fog': return 'mdi-weather-fog'
    case 'pdf': return 'mdi-file-pdf-box'
    case 'npc': return 'mdi-account'
    case 'location': return 'mdi-map-marker'
    case 'item': return 'mdi-sword'
    case 'lore': return 'mdi-book-open-variant'
    case 'encounter': return 'mdi-sword-cross'
    case 'player': return 'mdi-account-star'
    case 'faction': return 'mdi-shield-outline'
    case 'monster': return 'mdi-skull'
    case 'dice': return 'mdi-dice-d20'
    default: return 'mdi-square-outline'
  }
}
function tileName(tile: BoardTile): string {
  switch (tile.kind) {
    case 'markdown': {
      const first = tile.data.markdown?.split('\n').find(l => l.trim())
      return first ? first.replace(/^#+\s*/, '').slice(0, 40) : t('boards.text')
    }
    case 'image': return t('boards.image')
    case 'label': return tile.data.label || t('boards.addLabel')
    case 'web': return tile.data.webTitle || tile.data.url || t('boards.addWeb')
    case 'zone': return tile.data.zoneLabel || t('boards.addZone')
    case 'fog': return t('boards.fog')
    case 'pdf': return tile.data.pdfTitle || t('boards.pdf')
    case 'npc': case 'location': case 'item': case 'lore': case 'encounter': case 'player': case 'faction': case 'monster':
      return tile.data.entityName || t(`boards.${tile.kind}`)
    case 'dice': return t('boards.dice')
    default: return t('boards.text')
  }
}
function entityPreviewText(tile: BoardTile): string {
  return tile.data.entityDescription || `${tileName(tile)} · #${tile.data.entityId ?? '—'}`
}
function focusTile(tile: BoardTile, event: MouseEvent) {
  selected.value = [tile.uuid]
  if (event.ctrlKey || event.metaKey) {
    settingsOpen.value = true
  }
  else {
    centerOnTile(tile)
  }
}
function centerOnTile(tile: BoardTile) {
  if (!viewport.value) return
  view.x = viewport.value.clientWidth / 2 - (tile.x + tile.width / 2) * view.zoom
  view.y = viewport.value.clientHeight / 2 - (tile.y + tile.height / 2) * view.zoom
}
function record(before: string) {
  if (before !== snapshot()) {
    history.value.push(before)
    if (history.value.length > 100) history.value.shift()
    future.value = []
    schedule()
  }
}
function beginSettings() {
  settingsBefore = snapshot()
}
function change() {
  if (settingsBefore) record(settingsBefore)
  else schedule()
  settingsBefore = snapshot()
}
function removeBackground() {
  if (!board.value) return
  const before = snapshot()
  board.value.backgroundAssetId = null
  record(before)
}
function textChanged() {
  schedule()
}
function schedule() {
  pending = true
  saveState.value = 'saving'
  clearTimeout(timer)
  timer = setTimeout(saveNow, 600)
}
async function saveNow() {
  clearTimeout(timer)
  if (saving || !board.value || !pending) return
  saving = true
  const current = snapshot()
  try {
    await request(`${url}/document`, { method: 'PUT', body: JSON.parse(current) })
    lastSaved = current
    pending = snapshot() !== current
    saveState.value = pending ? 'saving' : 'saved'
  }
  catch {
    pending = true
    saveState.value = 'saveFailed'
  }
  finally {
    saving = false
    if (pending && saveState.value !== 'saveFailed') timer = setTimeout(saveNow, 100)
  }
}
function newTileAt(width: number, height: number, canvasX?: number, canvasY?: number): { x: number, y: number, width: number, height: number } {
  if (!board.value) return { x: 40, y: 40, width, height }
  if (canvasX !== undefined && canvasY !== undefined) {
    const x = Math.max(0, Math.min(board.value.width - width, canvasX - width / 2))
    const y = Math.max(0, Math.min(board.value.height - height, canvasY - height / 2))
    return constrainBoardRect({ x, y, width, height }, board.value, board.value.settings.grid.snap)
  }
  return newTilePosition(width, height)
}
function newTilePosition(width = 320, height = 200): { x: number, y: number, width: number, height: number } {
  if (!board.value || !viewport.value) return { x: 40, y: 40, width, height }
  const left = Math.max(0, -view.x / view.zoom), top = Math.max(0, -view.y / view.zoom)
  const right = Math.min(board.value.width, (viewport.value.clientWidth - view.x) / view.zoom)
  const bottom = Math.min(board.value.height, (viewport.value.clientHeight - view.y) / view.zoom)
  const startX = Math.ceil((left + 20) / 20) * 20, startY = Math.ceil((top + 20) / 20) * 20
  for (let y = startY; y + height <= bottom; y += height + 20) {
    for (let x = startX; x + width <= right; x += width + 20) {
      const occupied = tiles.value.some(tile => x < tile.x + tile.width && x + width > tile.x && y < tile.y + tile.height && y + height > tile.y)
      if (!occupied) return { x, y, width, height }
    }
  }
  return constrainBoardRect({ x: (left + right - width) / 2, y: (top + bottom - height) / 2, width, height }, board.value, board.value.settings.grid.snap)
}
function addText(canvasX?: number, canvasY?: number) {
  if (!board.value) return
  const before = snapshot()
  const tile: BoardTile = { uuid: newUuid(), kind: 'markdown', ...newTileAt(260, 180, canvasX, canvasY), zIndex: tiles.value.length + 1, locked: false, data: { version: 1, markdown: '', style: { fontSize: 18 } } }
  tiles.value.push(tile)
  selected.value = [tile.uuid]
  record(before)
}
function addLabel(canvasX?: number, canvasY?: number) {
  if (!board.value) return
  const before = snapshot()
  const tile: BoardTile = { uuid: newUuid(), kind: 'label', ...newTileAt(260, 60, canvasX, canvasY), zIndex: tiles.value.length + 1, locked: false, data: { version: 1, label: '' } }
  tiles.value.push(tile)
  selected.value = [tile.uuid]
  record(before)
}
function addZone(canvasX?: number, canvasY?: number) {
  if (!board.value) return
  const before = snapshot()
  const tile: BoardTile = { uuid: newUuid(), kind: 'zone', ...newTileAt(260, 180, canvasX, canvasY), zIndex: 1, locked: false, data: { version: 1, zoneColor: '#5a96ff', zoneLabel: '' } }
  tiles.value.push(tile)
  selected.value = [tile.uuid]
  record(before)
}
function addFog(canvasX?: number, canvasY?: number) {
  if (!board.value) return
  const before = snapshot()
  const maxZ = Math.max(0, ...tiles.value.map(t => t.zIndex))
  const tile: BoardTile = { uuid: newUuid(), kind: 'fog', ...newTileAt(400, 300, canvasX, canvasY), zIndex: maxZ + 1, locked: false, data: { version: 1 } }
  tiles.value.push(tile)
  selected.value = [tile.uuid]
  record(before)
}
async function upload(event: Event): Promise<Asset | null> {
  const input = event.target as HTMLInputElement, file = input.files?.[0]
  input.value = ''
  if (!file) return null
  try {
    const form = new FormData()
    form.append('image', file)
    const asset = await request(`${base}/assets`, { method: 'POST', body: form }) as Asset
    if (!assets.value.some(a => a.id === asset.id)) assets.value.push(asset)
    return asset
  }
  catch {
    error.value = t('boards.saveError')
    return null
  }
}
async function uploadImage(event: Event) {
  const asset = await upload(event)
  if (!asset) return
  const before = snapshot()
  const tile: BoardTile = { uuid: newUuid(), kind: 'image', ...newTilePosition(480, 300), zIndex: tiles.value.length + 1, locked: false, data: { version: 1, assetId: asset.id } }
  tiles.value.push(tile)
  selected.value = [tile.uuid]
  record(before)
}
async function uploadBackground(event: Event) {
  const asset = await upload(event)
  if (asset && board.value) {
    const before = snapshot()
    board.value.backgroundAssetId = asset.id
    record(before)
  }
}
function getMinZoom(): number {
  if (!board.value || !viewport.value) return 0.1
  const vw = viewport.value.clientWidth
  const vh = viewport.value.clientHeight
  if (!vw || !vh) return 0.1
  // At BOARD_FIT_ZOOM the board fills the viewport; allow ~5% more zoom-out
  return Math.max(vw / board.value.width, vh / board.value.height) * 0.95
}
function zoomBy(factor: number) {
  if (!viewport.value) return
  const x = viewport.value.clientWidth / 2, y = viewport.value.clientHeight / 2
  const zoom = Math.max(getMinZoom(), Math.min(4, view.zoom * factor))
  view.x = x - (x - view.x) * zoom / view.zoom
  view.y = y - (y - view.y) * zoom / view.zoom
  view.zoom = zoom
}
function center() {
  if (!board.value || !viewport.value) return
  view.x = (viewport.value.clientWidth - board.value.width * view.zoom) / 2
  view.y = (viewport.value.clientHeight - board.value.height * view.zoom) / 2
}
function fitContent(maxZoom = 2) {
  if (!board.value || !viewport.value) return
  const vw = viewport.value.clientWidth
  const vh = viewport.value.clientHeight
  if (!vw || !vh) return
  if (!tiles.value.length) {
    view.zoom = Math.min(vw / board.value.width, vh / board.value.height, 1) * 0.9
    center()
    return
  }
  const minX = Math.min(...tiles.value.map(t => t.x)), minY = Math.min(...tiles.value.map(t => t.y))
  const maxX = Math.max(...tiles.value.map(t => t.x + t.width)), maxY = Math.max(...tiles.value.map(t => t.y + t.height))
  view.zoom = Math.min(vw / (maxX - minX + 80), vh / (maxY - minY + 80), maxZoom)
  view.x = (vw - (maxX + minX) * view.zoom) / 2
  view.y = (vh - (maxY + minY) * view.zoom) / 2
}
function clampView() {
  if (!board.value || !viewport.value) return
  const vw = viewport.value.clientWidth
  const vh = viewport.value.clientHeight
  const bw = board.value.width * view.zoom
  const bh = board.value.height * view.zoom
  const margin = 48
  if (bw >= vw) {
    view.x = Math.max(vw - bw, Math.min(0, view.x))
  }
  else {
    const cx = (vw - bw) / 2
    view.x = Math.max(cx - margin, Math.min(cx + margin, view.x))
  }
  if (bh >= vh) {
    view.y = Math.max(vh - bh, Math.min(0, view.y))
  }
  else {
    const cy = (vh - bh) / 2
    view.y = Math.max(cy - margin, Math.min(cy + margin, view.y))
  }
}
function wheelZoom(event: WheelEvent) {
  if (!viewport.value || zoomLocked.value) return
  const rect = viewport.value.getBoundingClientRect(), x = event.clientX - rect.left, y = event.clientY - rect.top
  const zoom = Math.max(getMinZoom(), Math.min(4, view.zoom * Math.exp(-event.deltaY * 0.001)))
  view.x = x - (x - view.x) * zoom / view.zoom
  view.y = y - (y - view.y) * zoom / view.zoom
  view.zoom = zoom
  clampView()
}
function textareaPointer(event: PointerEvent) {
  event.stopPropagation()
  if (event.pointerType === 'touch') startPan(event)
}
function screenToBoard(clientX: number, clientY: number): { x: number, y: number } {
  const rect = viewport.value!.getBoundingClientRect()
  return { x: (clientX - rect.left - view.x) / view.zoom, y: (clientY - rect.top - view.y) / view.zoom }
}

function paintFogAtPointer(clientX: number, clientY: number) {
  if (!board.value || !viewport.value) return
  const gs = board.value.settings.grid.size || 20
  const { x, y } = screenToBoard(clientX, clientY)
  const col = Math.floor(x / gs)
  const row = Math.floor(y / gs)
  if (lastFogCell.value?.col === col && lastFogCell.value?.row === row) return
  lastFogCell.value = { col, row }

  const brushCells = getBrushCells()
  const fogSet = getFogCells()
  let changed = false

  if (toolMode.value === 'fog-paint') {
    for (const { dr, dc } of brushCells) {
      const key = `${col + dc},${row + dr}`
      if (!fogSet.has(key)) { fogSet.add(key); changed = true }
    }
  }
  else if (toolMode.value === 'fog-erase') {
    for (const { dr, dc } of brushCells) {
      const key = `${col + dc},${row + dr}`
      if (fogSet.has(key)) { fogSet.delete(key); changed = true }
    }
  }

  if (changed) setFogCells(fogSet)
}

function startPan(event: PointerEvent) {
  if (event.button !== 0 && event.button !== 1) return
  if (toolMode.value === 'fog-paint' || toolMode.value === 'fog-erase') {
    if (event.button !== 0) return
    isFogPainting.value = true
    lastFogCell.value = null
    fogPaintBefore = snapshot()
    viewport.value?.setPointerCapture(event.pointerId)
    paintFogAtPointer(event.clientX, event.clientY)
    return
  }
  isGesturing.value = true
  viewport.value?.focus({ preventScroll: true })
  if (event.pointerType === 'touch') {
    touches.set(event.pointerId, { x: event.clientX, y: event.clientY })
    viewport.value?.setPointerCapture(event.pointerId)
    if (touches.size === 2 && viewport.value) {
      const [a, b] = [...touches.values()] as [{ x: number, y: number }, { x: number, y: number }]
      const rect = viewport.value.getBoundingClientRect()
      const cx = (a.x + b.x) / 2 - rect.left, cy = (a.y + b.y) / 2 - rect.top
      pinch = { distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), zoom: view.zoom, worldX: (cx - view.x) / view.zoom, worldY: (cy - view.y) / view.zoom }
      gesture = null
      return
    }
  }
  gesture = { type: 'pan', x: event.clientX, y: event.clientY, viewX: view.x, viewY: view.y, before: snapshot(), originals: [], pointer: event.pointerId }
  viewport.value?.setPointerCapture(event.pointerId)
}
function startTile(event: PointerEvent, tile: BoardTile) {
  // In fog mode, tiles should not intercept — route to fog painter instead
  if (toolMode.value === 'fog-paint' || toolMode.value === 'fog-erase') {
    if (event.button !== 0) return
    isFogPainting.value = true
    lastFogCell.value = null
    if (fogPaintBefore === null) fogPaintBefore = snapshot()
    viewport.value?.setPointerCapture(event.pointerId)
    paintFogAtPointer(event.clientX, event.clientY)
    return
  }
  isGesturing.value = true
  if (event.pointerType === 'touch') {
    startPan(event)
    return
  }
  if (event.button !== 0) return
  viewport.value?.focus({ preventScroll: true })
  if (event.shiftKey) selected.value = selected.value.includes(tile.uuid) ? selected.value.filter(id => id !== tile.uuid) : [...selected.value, tile.uuid]
  else if (!selected.value.includes(tile.uuid)) selected.value = [tile.uuid]
  // Track click target for entity tiles (pointer capture redirects pointerup to viewport, so click event may not reach the tile)
  if (BOARD_ENTITY_TILE_KINDS.includes(tile.kind as BoardEntityTileKind) && tile.data.entityId) {
    tileClickTarget = { tile, x: event.clientX, y: event.clientY }
  }
  if (tile.locked) return
  gesture = { type: 'move', x: event.clientX, y: event.clientY, viewX: view.x, viewY: view.y, before: snapshot(), originals: JSON.parse(JSON.stringify(tiles.value.filter(t => selected.value.includes(t.uuid) && !t.locked))), pointer: event.pointerId }
  viewport.value?.setPointerCapture(event.pointerId)
}
function startResize(event: PointerEvent, tile: BoardTile) {
  isGesturing.value = true
  gesture = { type: 'resize', x: event.clientX, y: event.clientY, viewX: view.x, viewY: view.y, before: snapshot(), originals: [JSON.parse(JSON.stringify(tile))], pointer: event.pointerId }
  viewport.value?.setPointerCapture(event.pointerId)
}
function pointerMove(event: PointerEvent) {
  if (isFogMode.value && viewport.value) {
    const rect = viewport.value.getBoundingClientRect()
    const bx = (event.clientX - rect.left - view.x) / view.zoom
    const by = (event.clientY - rect.top - view.y) / view.zoom
    fogMousePos.value = { x: bx, y: by }
  }
  if (isFogPainting.value) {
    paintFogAtPointer(event.clientX, event.clientY)
    return
  }
  if (touches.has(event.pointerId)) touches.set(event.pointerId, { x: event.clientX, y: event.clientY })
  if (pinch && touches.size >= 2 && viewport.value) {
    const [a, b] = [...touches.values()] as [{ x: number, y: number }, { x: number, y: number }]
    const rect = viewport.value.getBoundingClientRect()
    const cx = (a.x + b.x) / 2 - rect.left, cy = (a.y + b.y) / 2 - rect.top
    view.zoom = Math.max(getMinZoom(), Math.min(4, pinch.zoom * Math.hypot(a.x - b.x, a.y - b.y) / pinch.distance))
    view.x = cx - pinch.worldX * view.zoom
    view.y = cy - pinch.worldY * view.zoom
    return
  }
  if (!gesture || event.pointerId !== gesture.pointer || !board.value) return
  if (gesture.type === 'move' && viewport.value) {
    const vpRect = viewport.value.getBoundingClientRect()
    const edgePx = 60, maxSpeed = 14
    const nearLeft = event.clientX - vpRect.left
    const nearRight = vpRect.right - event.clientX
    const nearTop = event.clientY - vpRect.top
    const nearBottom = vpRect.bottom - event.clientY
    let sx = 0, sy = 0
    if (nearLeft < edgePx) sx = (edgePx - nearLeft) / edgePx * maxSpeed
    if (nearRight < edgePx) sx = -(edgePx - nearRight) / edgePx * maxSpeed
    if (nearTop < edgePx) sy = (edgePx - nearTop) / edgePx * maxSpeed
    if (nearBottom < edgePx) sy = -(edgePx - nearBottom) / edgePx * maxSpeed
    if (sx !== 0 || sy !== 0) {
      view.x += sx
      view.y += sy
      clampView()
      gesture.x += sx
      gesture.y += sy
    }
  }
  const dx = event.clientX - gesture.x, dy = event.clientY - gesture.y
  // Clear click target if user moves beyond drag threshold
  if (tileClickTarget && Math.sqrt(dx * dx + dy * dy) > 5) tileClickTarget = null
  if (gesture.type === 'pan') {
    view.x = gesture.viewX + dx
    view.y = gesture.viewY + dy
    clampView()
    return
  }
  for (const original of gesture.originals) {
    const tile = tiles.value.find(t => t.uuid === original.uuid)
    if (!tile) continue
    const rect = gesture.type === 'move'
      ? { ...original, x: original.x + dx / view.zoom, y: original.y + dy / view.zoom }
      : { ...original, width: original.width + dx / view.zoom, height: original.height + dy / view.zoom }
    Object.assign(tile, constrainBoardRect(rect, board.value, board.value.settings.grid.snap && !event.altKey))
  }
}
function pointerEnd(event: PointerEvent) {
  if (isFogPainting.value) {
    isFogPainting.value = false
    lastFogCell.value = null
    if (fogPaintBefore !== null) {
      record(fogPaintBefore)
      fogPaintBefore = null
    }
    schedule()
    return
  }
  touches.delete(event.pointerId)
  if (pinch) {
    if (touches.size < 2) pinch = null
    return
  }
  if (!gesture || event.pointerId !== gesture.pointer) return
  const before = gesture.before
  // Check if this was a click (no drag) on an entity tile — pointer capture redirects pointerup to
  // the viewport, so the click event may not reach the tile-entity-wrap handler; we fire it here.
  const clickedTile = tileClickTarget
  tileClickTarget = null
  gesture = null
  isGesturing.value = false
  record(before)
  if (clickedTile) openEntityInWindow(clickedTile.tile)
}
function restoreSnapshot(value: string) {
  const state = JSON.parse(value) as { board: Board, tiles: BoardTile[] }
  board.value = state.board
  tiles.value = state.tiles
  selected.value = []
  schedule()
}
function undo() {
  const previous = history.value.pop()
  if (previous) {
    future.value.push(snapshot())
    restoreSnapshot(previous)
  }
}
function redo() {
  const next = future.value.pop()
  if (next) {
    history.value.push(snapshot())
    restoreSnapshot(next)
  }
}
function deleteSelection() {
  const before = snapshot()
  tiles.value = tiles.value.filter(tile => !selected.value.includes(tile.uuid) || tile.locked)
  selected.value = []
  record(before)
}
function duplicateSelection() {
  const before = snapshot()
  const copies = tiles.value.filter(t => selected.value.includes(t.uuid)).map(t => ({ ...JSON.parse(JSON.stringify(t)), uuid: newUuid(), x: Math.min(t.x + 20, board.value!.width - t.width), y: Math.min(t.y + 20, board.value!.height - t.height), zIndex: t.zIndex + 1 } as BoardTile))
  tiles.value.push(...copies)
  selected.value = copies.map(t => t.uuid)
  record(before)
}
function toggleLock() {
  const before = snapshot()
  for (const tile of tiles.value.filter(t => selected.value.includes(t.uuid)))
    tile.locked = !tile.locked
  record(before)
}
function bringToFront() {
  const before = snapshot()
  const max = Math.max(0, ...tiles.value.map(t => t.zIndex))
  tiles.value.filter(t => selected.value.includes(t.uuid)).forEach((t, i) => {
    t.zIndex = max + i + 1
  })
  record(before)
}
// Keep alias used by selection toolbar
const bringForward = bringToFront
function sendToBack() {
  const before = snapshot()
  const min = Math.min(0, ...tiles.value.map(t => t.zIndex))
  tiles.value.filter(t => selected.value.includes(t.uuid)).forEach((t, i) => {
    t.zIndex = min - i - 1
  })
  record(before)
}
// Keep alias used by selection toolbar
const sendBackward = sendToBack
function bringOneForward() {
  const before = snapshot()
  const sel = new Set(selected.value)
  const all = [...tiles.value].sort((a, b) => a.zIndex - b.zIndex)
  for (let i = all.length - 2; i >= 0; i--) {
    if (sel.has(all[i]!.uuid) && !sel.has(all[i + 1]!.uuid)) {
      const tmp = all[i]!.zIndex
      all[i]!.zIndex = all[i + 1]!.zIndex
      all[i + 1]!.zIndex = tmp
    }
  }
  tiles.value = all
  record(before)
}
function sendOneBackward() {
  const before = snapshot()
  const sel = new Set(selected.value)
  const all = [...tiles.value].sort((a, b) => a.zIndex - b.zIndex)
  for (let i = 1; i < all.length; i++) {
    if (sel.has(all[i]!.uuid) && !sel.has(all[i - 1]!.uuid)) {
      const tmp = all[i]!.zIndex
      all[i]!.zIndex = all[i - 1]!.zIndex
      all[i - 1]!.zIndex = tmp
    }
  }
  tiles.value = all
  record(before)
}
const gridMode = computed({
  get: () => {
    if (!board.value) return 'off'
    const style = (board.value.settings.grid as any).style
    if (style) return style as 'off' | 'dots' | 'lines'
    return board.value.settings.grid.visible ? 'dots' : 'off'
  },
  set: (val: 'off' | 'dots' | 'lines') => {
    if (!board.value) return
    ;(board.value.settings.grid as any).style = val
    board.value.settings.grid.visible = val !== 'off'
  },
})

function onGridModeChange() {
  change()
}

function toggleGrid() {
  if (!board.value) return
  beginSettings()
  const modes: Array<'off' | 'dots' | 'lines'> = ['off', 'dots', 'lines']
  const current = gridMode.value
  const next = modes[(modes.indexOf(current) + 1) % modes.length]!
  gridMode.value = next
  change()
}
function setLabelColor(color: string) {
  const tile = selectedTile.value
  if (!tile || tile.kind !== 'label') return
  const before = snapshot()
  tile.data.labelColor = color
  record(before)
}
function setZoneColor(color: string) {
  const tile = selectedTile.value
  if (!tile || tile.kind !== 'zone') return
  const before = snapshot()
  tile.data.zoneColor = color
  record(before)
}
// Context menu helpers
function showCtxMenu(x: number, y: number, target: string | null) {
  ctxMenu.show = true
  ctxMenu.x = Math.min(x, window.innerWidth - 210)
  ctxMenu.y = Math.min(y, window.innerHeight - 400)
  ctxMenu.target = target
}
function hideCtxMenu() {
  ctxMenu.show = false
}
function onViewportContextMenu(e: MouseEvent) {
  if (viewport.value) {
    const rect = viewport.value.getBoundingClientRect()
    ctxMenu.canvasX = (e.clientX - rect.left - view.x) / view.zoom
    ctxMenu.canvasY = (e.clientY - rect.top - view.y) / view.zoom
  }
  showCtxMenu(e.clientX, e.clientY, null)
}
function onCanvasBgDown(e: PointerEvent) {
  if (e.button === 0) selected.value = []
}
function showTileContextMenu(e: MouseEvent, tile: BoardTile) {
  if (!selected.value.includes(tile.uuid)) selected.value = [tile.uuid]
  showCtxMenu(e.clientX, e.clientY, tile.uuid)
}
function addToolTile(kind: string) {
  if (!board.value || !viewport.value) return
  const cx = Math.round((-view.x + viewport.value.clientWidth / 2) / view.zoom)
  const cy = Math.round((-view.y + viewport.value.clientHeight / 2) / view.zoom)
  if (kind === 'text') addText(cx, cy)
  else if (kind === 'label') addLabel(cx, cy)
  else if (kind === 'zone') addZone(cx, cy)
  else if (kind === 'web') {
    const url2 = prompt(t('boards.webUrlPrompt') || 'Enter URL:')
    if (!url2 || !board.value) return
    const before = snapshot()
    const tile: BoardTile = { uuid: newUuid(), kind: 'web', ...newTileAt(480, 300, cx, cy), zIndex: tiles.value.length + 1, locked: false, data: { version: 1, url: url2, webTitle: '' } }
    tiles.value.push(tile)
    selected.value = [tile.uuid]
    record(before)
  }
}
function ctxAddText() {
  hideCtxMenu()
  addText(ctxMenu.canvasX, ctxMenu.canvasY)
}
function ctxAddLabel() {
  hideCtxMenu()
  addLabel(ctxMenu.canvasX, ctxMenu.canvasY)
}
function ctxAddImage() {
  hideCtxMenu()
  imageInput.value?.click()
}
function ctxAddWeb() {
  hideCtxMenu()
  if (!board.value) return
  const before = snapshot()
  const tile: BoardTile = { uuid: newUuid(), kind: 'web', ...newTileAt(480, 300, ctxMenu.canvasX, ctxMenu.canvasY), zIndex: tiles.value.length + 1, locked: false, data: { version: 1, url: '', webTitle: '' } }
  tiles.value.push(tile)
  selected.value = [tile.uuid]
  record(before)
}
function ctxAddZone() {
  hideCtxMenu()
  addZone(ctxMenu.canvasX, ctxMenu.canvasY)
}
function ctxAddFog() {
  hideCtxMenu()
  addFog(ctxMenu.canvasX, ctxMenu.canvasY)
}
function ctxPaste() {
  hideCtxMenu()
  if (!clipboard.length || !board.value) return
  const before = snapshot()
  const copies = clipboard.map(t => ({ ...t, uuid: newUuid(), x: Math.min(t.x + 20, board.value!.width - t.width), y: Math.min(t.y + 20, board.value!.height - t.height) }))
  tiles.value.push(...copies)
  selected.value = copies.map(t => t.uuid)
  record(before)
}
function ctxDuplicate() {
  hideCtxMenu()
  duplicateSelection()
}
function ctxToggleLock() {
  hideCtxMenu()
  toggleLock()
}
function ctxBringForward() {
  hideCtxMenu()
  bringForward()
}
function ctxSendBackward() {
  hideCtxMenu()
  sendBackward()
}
function ctxDelete() {
  hideCtxMenu()
  deleteSelection()
}
function ctxSetStyle(key: 'opacity' | 'fontSize' | 'textColor', value: number | string) {
  if (!ctxTile.value) return
  const before = snapshot()
  ctxTile.value.data.style = { ...ctxTile.value.data.style, [key]: value }
  record(before)
  schedule()
}
function ctxToggleBg() {
  if (!ctxTile.value) return
  const before = snapshot()
  const current = ctxTile.value.data.style?.bgEnabled ?? (ctxTile.value.kind !== 'label')
  ctxTile.value.data.style = { ...ctxTile.value.data.style, bgEnabled: !current }
  record(before)
}
function ctxToggleBorder() {
  if (!ctxTile.value) return
  const before = snapshot()
  const current = ctxTile.value.data.style?.borderEnabled ?? true
  ctxTile.value.data.style = { ...ctxTile.value.data.style, borderEnabled: !current }
  record(before)
}
function ctxSetZoneColor(color: string) {
  if (!ctxTile.value || ctxTile.value.kind !== 'zone') return
  const before = snapshot()
  ctxTile.value.data.zoneColor = color
  record(before)
}
async function ctxTogglePlayerVisibility() {
  hideCtxMenu()
  const uuid = ctxMenu.target
  if (!uuid) return
  const current = viewerPolicies.value[uuid]
  selected.value = [uuid]
  policyDraft.visible = !current?.visible
  policyDraft.summary = current?.summary ?? ''
  await applyViewerPolicy()
}
function ctxToggleFog() {
  hideCtxMenu()
  const tile = ctxTile.value
  if (!tile || tile.kind !== 'image') return
  const before = snapshot()
  tile.data.fogEnabled = !tile.data.fogEnabled
  record(before)
}
function openPdfPicker(position?: { x: number, y: number }) {
  pdfPosition = position
  pdfInput.value?.click()
}
function ctxAddPdf() {
  hideCtxMenu()
  openPdfPicker({ x: ctxMenu.canvasX, y: ctxMenu.canvasY })
}
function openEntityPicker(position?: { x: number, y: number }, initialKind?: string, limitKinds?: string[]) {
  entityPosition = position
  entityPickerKind.value = initialKind ?? 'npc'
  entityPickerLimitKinds.value = limitKinds
  entitySelectOpen.value = true
}
function openQuickCreate(kind: 'npc' | 'location' | 'item') {
  entityPosition = { x: ctxMenu.canvasX, y: ctxMenu.canvasY }
  quickCreateKind.value = kind
  hideCtxMenu()
  quickCreateOpen.value = true
}
const zoomLocked = ref(false)
function toggleZoomLock() { zoomLocked.value = !zoomLocked.value }

function ctxLinkEntity(kind: string) {
  hideCtxMenu()
  openEntityPicker({ x: ctxMenu.canvasX, y: ctxMenu.canvasY }, kind, [kind])
}
function ctxLinkCharacter() {
  hideCtxMenu()
  openEntityPicker({ x: ctxMenu.canvasX, y: ctxMenu.canvasY }, 'npc', ['npc', 'player', 'monster'])
}
function ctxLinkEntityOther() {
  hideCtxMenu()
  openEntityPicker({ x: ctxMenu.canvasX, y: ctxMenu.canvasY }, 'lore', ['lore', 'faction', 'encounter'])
}
async function ctxLinkLibrary() {
  hideCtxMenu()
  libraryPickerOpen.value = true
  libraryLoading.value = true
  try {
    libraryPdfs.value = await $fetch<typeof libraryPdfs.value>('/api/library', { query: { campaignId } })
  }
  catch { libraryPdfs.value = [] }
  finally { libraryLoading.value = false }
}
function linkLibraryPdf(pdf: LibraryPdfLink) {
  if (!board.value || !pdf.assetId) return
  const before = snapshot()
  const tile: BoardTile = {
    uuid: newUuid(), kind: 'pdf', ...newTileAt(480, 300, ctxMenu.canvasX, ctxMenu.canvasY),
    zIndex: tiles.value.length + 1, locked: false,
    data: { version: 1, pdfAssetId: pdf.assetId, pdfTitle: pdf.title, pdfStorageKey: pdf.storageKey },
  }
  tiles.value.push(tile)
  selected.value = [tile.uuid]
  libraryPickerOpen.value = false
  record(before)
}
async function ctxAddDiceTile() {
  if (!board.value) return
  const before = snapshot()
  const tile: BoardTile = {
    uuid: newUuid(),
    kind: 'dice',
    ...newTileAt(300, 220, ctxMenu.canvasX, ctxMenu.canvasY),
    zIndex: tiles.value.length + 1,
    locked: false,
    data: { version: 1 },
  }
  tiles.value.push(tile)
  selected.value = [tile.uuid]
  record(before)
  hideCtxMenu()
  // Auto-mark as visible to players by default
  try {
    suspendViewer()
    const result = await request(url + '/visibility', { method: 'PUT', body: { uuid: tile.uuid, visible: true, summary: null } }) as ViewerPolicy
    viewerPolicies.value = { ...viewerPolicies.value, [tile.uuid]: result }
    resumeViewer()
  }
  catch { /* non-fatal, GM can enable manually */ }
}
function toggleEntityCollapsed(tile: BoardTile) {
  const before = snapshot()
  const wasCollapsed = tile.data.entityCollapsed
  tile.data.entityCollapsed = !wasCollapsed
  if (!wasCollapsed) {
    tile.width = 80
    tile.height = 80
  }
  else {
    tile.width = 320
    tile.height = 200
  }
  record(before)
}
function onEntityPickerCreate(kind: string) {
  if (['npc', 'location', 'item'].includes(kind)) {
    openQuickCreate(kind as 'npc' | 'location' | 'item')
  }
}
function ctxAddEntity() {
  hideCtxMenu()
  openEntityPicker({ x: ctxMenu.canvasX, y: ctxMenu.canvasY })
}
async function uploadPdf(event: Event) {
  const input = event.target as HTMLInputElement, file = input.files?.[0]
  input.value = ''
  if (!file || !board.value) return
  const form = new FormData()
  form.append('file', file)
  try {
    const asset = await $fetch<Asset>(`${base}/assets`, { method: 'POST', body: form })
    assets.value.push(asset)
    const before = snapshot()
    const tile: BoardTile = { uuid: newUuid(), kind: 'pdf', ...newTileAt(480, 300, pdfPosition?.x, pdfPosition?.y), zIndex: tiles.value.length + 1, locked: false, data: { version: 1, pdfAssetId: asset.id, pdfTitle: file.name.replace(/\.pdf$/i, '') } }
    tiles.value.push(tile)
    selected.value = [tile.uuid]
    record(before)
  }
  catch { error.value = t('boards.uploadError') }
}
function onEntitySelected(kind: string, entity: { id: number, uuid: string, name: string, description?: string | null, image_url?: string }) {
  if (!board.value) return
  if (!BOARD_ENTITY_TILE_KINDS.includes(kind as BoardEntityTileKind)) return
  const before = snapshot()
  const tile: BoardTile = {
    uuid: newUuid(),
    kind: kind as BoardEntityTileKind,
    ...newTileAt(80, 80, entityPosition?.x, entityPosition?.y),
    zIndex: tiles.value.length + 1,
    locked: false,
    data: {
      version: 1,
      entityId: entity.id,
      entityUuid: kind === 'monster' ? `monster-${entity.id}` : entity.uuid,
      entityName: entity.name,
      entityDescription: entity.description?.slice(0, 200),
      entityImageKey: entity.image_url,
      entityCollapsed: true,
    },
  }
  tiles.value.push(tile)
  selected.value = [tile.uuid]
  record(before)
}
async function openEntityInWindow(tile: BoardTile) {
  if (!BOARD_ENTITY_TILE_KINDS.includes(tile.kind as BoardEntityTileKind)) return
  if (tile.kind === 'monster') {
    if (!tile.data.entityId) return
    openWindow({ id: `monster-${tile.data.entityId}`, resourceKey: `monster-${tile.data.entityId}`, title: tile.data.entityName ?? 'Monster', x: 100, y: 100, width: 420, height: 560, meta: { entityKind: 'monster', entityId: tile.data.entityId } })
    return
  }
  let entityId = tile.data.entityId
  if (!entityId && tile.data.entityUuid) {
    try {
      const ent = await $fetch<{ id: number }>(`/api/entities/by-uuid/${tile.data.entityUuid}`)
      entityId = ent?.id
    }
    catch (err) {
      console.warn('[board] by-uuid lookup failed:', err)
    }
  }
  if (!entityId) {
    console.warn('[board] openEntityInWindow: no entityId for tile', tile.uuid, tile.data)
    return
  }
  openWindow({ id: `entity-${entityId}-${tile.kind}`, resourceKey: `entity-${tile.kind}-${entityId}`, title: tile.data.entityName ?? tile.kind, x: 100, y: 100, width: 400, height: 500, meta: { entityKind: tile.kind, entityId } })
}

const ENTITY_KIND_ROUTE: Record<string, string> = { npc: 'npcs', location: 'locations', item: 'items', lore: 'lore', encounter: 'encounters', player: 'players', faction: 'factions', monster: 'monsters' }

function openEntityInNewTab(tile: BoardTile) {
  if (!tile.data.entityId) return
  const route = ENTITY_KIND_ROUTE[tile.kind] ?? tile.kind + 's'
  navigateTo(`/${route}?highlight=${tile.data.entityId}`, { open: { target: '_blank' } })
}
function openPdfInWindow(tile: BoardTile) {
  if (tile.kind !== 'pdf' || (!tile.data.pdfAssetId && !tile.data.pdfStorageKey)) return
  const asset = assets.value.find(a => a.id === tile.data.pdfAssetId)
  const assetKey = asset?.storage_key ?? tile.data.pdfStorageKey ?? null
  openWindow({ id: `pdf-${tile.data.pdfAssetId ?? tile.data.pdfStorageKey}`, resourceKey: `pdf-${tile.data.pdfAssetId ?? tile.data.pdfStorageKey}`, title: tile.data.pdfTitle ?? 'PDF', x: 120, y: 80, width: 600, height: 700, meta: { assetKey } })
}
function startSession() {
  sessionActive.value = true
  sessionTimer.start()
  // Resume viewer, start music if paused
  resumeViewer()
}
function endSession() {
  sessionActive.value = false
  sessionTimer.stop()
  suspendViewer()
}

function keydown(event: KeyboardEvent) {
  const target = event.target as HTMLElement
  if (!viewport.value?.contains(target) || /INPUT|TEXTAREA|SELECT/.test(target.tagName) || target.isContentEditable) return
  if (ctxMenu.show) {
    hideCtxMenu()
    return
  }
  if (!board.value) return
  const mod = event.ctrlKey || event.metaKey, key = event.key.toLowerCase()
  if (mod && key === 'z') {
    event.preventDefault()
    if (event.shiftKey) redo()
    else undo()
  }
  else if (mod && key === 'y') {
    event.preventDefault()
    redo()
  }
  else if (mod && key === 'a') {
    event.preventDefault()
    selected.value = tiles.value.map(t => t.uuid)
  }
  else if (mod && key === 'c') {
    clipboard = JSON.parse(JSON.stringify(tiles.value.filter(t => selected.value.includes(t.uuid))))
  }
  else if (mod && key === 'v' && clipboard.length) {
    event.preventDefault()
    const before = snapshot()
    const copies = clipboard.map(t => ({ ...t, uuid: newUuid(), x: Math.min(t.x + 20, board.value!.width - t.width), y: Math.min(t.y + 20, board.value!.height - t.height) }))
    tiles.value.push(...copies)
    selected.value = copies.map(t => t.uuid)
    record(before)
  }
  else if (mod && key === 'd') {
    event.preventDefault()
    duplicateSelection()
  }
  else if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(key)) {
    event.preventDefault()
    const before = snapshot(), step = event.altKey ? 1 : 20
    for (const tile of tiles.value.filter(tile => selected.value.includes(tile.uuid) && !tile.locked)) {
      const dx = key === 'arrowleft' ? -step : key === 'arrowright' ? step : 0
      const dy = key === 'arrowup' ? -step : key === 'arrowdown' ? step : 0
      Object.assign(tile, constrainBoardRect({ ...tile, x: tile.x + dx, y: tile.y + dy }, board.value, board.value.settings.grid.snap && !event.altKey))
    }
    record(before)
  }
  else if (key === 'delete' || key === 'backspace') {
    event.preventDefault()
    deleteSelection()
  }
}
function beforeUnload(event: BeforeUnloadEvent) {
  if (board.value && (pending || saving || snapshot() !== lastSaved)) {
    event.preventDefault()
    event.returnValue = ''
  }
}

// ── Minimap ───────────────────────────────────────────────
const minimapCanvas = ref<HTMLCanvasElement | null>(null)
const minimapCollapsed = ref(false)

function toggleMinimap() {
  minimapCollapsed.value = !minimapCollapsed.value
  if (import.meta.client) {
    try {
      localStorage.setItem(`dm-minimap-${boardId}`, minimapCollapsed.value ? '1' : '0')
    }
    catch { /* ignore */ }
  }
}

function minimapNavigate(e: MouseEvent) {
  if (!board.value || !viewport.value || !minimapCanvas.value) return
  const rect = minimapCanvas.value.getBoundingClientRect()
  const cx = minimapCanvas.value.width, cy = minimapCanvas.value.height
  const scaleX = board.value.width / cx, scaleY = board.value.height / cy
  const bx = (e.clientX - rect.left) * scaleX
  const by = (e.clientY - rect.top) * scaleY
  const vw = viewport.value.clientWidth, vh = viewport.value.clientHeight
  view.x = vw / 2 - bx * view.zoom
  view.y = vh / 2 - by * view.zoom
}

function drawMinimap() {
  const canvas = minimapCanvas.value
  if (!canvas || !board.value || !viewport.value || minimapCollapsed.value) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const cw = canvas.width, ch = canvas.height
  const scaleX = cw / board.value.width, scaleY = ch / board.value.height
  ctx.clearRect(0, 0, cw, ch)

  // Board background — theme-aware
  const computedStyles = getComputedStyle(document.documentElement)
  const bgBase = computedStyles.getPropertyValue('--dm-bg-base').trim() || '#17151A'
  const accentRgb = computedStyles.getPropertyValue('--dm-accent-rgb').trim() || '198,154,80'
  ctx.fillStyle = bgBase
  ctx.fillRect(0, 0, cw, ch)

  // Grid dots — theme-aware
  ctx.fillStyle = `rgba(${accentRgb},0.18)`
  const gs = board.value.settings.grid.size || 20
  for (let x = 0; x < board.value.width; x += gs * 10) {
    for (let y = 0; y < board.value.height; y += gs * 10) {
      ctx.fillRect(Math.round(x * scaleX), Math.round(y * scaleY), 1, 1)
    }
  }

  // Tiles
  for (const tile of tiles.value) {
    const tx = tile.x * scaleX, ty = tile.y * scaleY
    const tw = Math.max(2, tile.width * scaleX), th = Math.max(2, tile.height * scaleY)
    const alpha = 0.7
    if (tile.kind === 'zone') ctx.fillStyle = `rgba(80,120,200,${alpha})`
    else if (tile.kind === 'fog') ctx.fillStyle = `rgba(30,40,80,${alpha})`
    else if (tile.kind === 'image') ctx.fillStyle = `rgba(60,180,100,${alpha})`
    else if (['npc', 'location', 'item', 'lore', 'encounter'].includes(tile.kind)) ctx.fillStyle = `rgba(201,168,76,${alpha})`
    else ctx.fillStyle = `rgba(100,130,220,${alpha})`
    ctx.fillRect(tx, ty, tw, th)
  }

  // Viewport rect
  const vw = viewport.value.clientWidth, vh = viewport.value.clientHeight
  const vx = -view.x / view.zoom * scaleX
  const vy = -view.y / view.zoom * scaleY
  const vw2 = vw / view.zoom * scaleX
  const vh2 = vh / view.zoom * scaleY
  ctx.strokeStyle = `rgba(${accentRgb},0.90)`
  ctx.lineWidth = 1
  ctx.strokeRect(vx, vy, vw2, vh2)
}

watchEffect(() => {
  if (!minimapCollapsed.value) {
    // Track dependencies
    void tiles.value.length
    void view.x
    void view.y
    void view.zoom
    void board.value?.width
    nextTick(drawMinimap)
  }
})

onBeforeRouteLeave(() => (!pending && !saving) || window.confirm(t('boards.unsaved')))
onMounted(async () => {
  window.addEventListener('keydown', keydown)
  window.addEventListener('beforeunload', beforeUnload)
  if (import.meta.client) {
    try {
      minimapCollapsed.value = localStorage.getItem(`dm-minimap-${boardId}`) === '1'
    }
    catch { /* ignore */ }
  }
  try {
    const result = await request(url) as Response
    const raw = result.board
    const parsedSettings = JSON.parse(raw.settings_json) as Settings
    if (parsedSettings.background.viewerVisible === undefined) parsedSettings.background.viewerVisible = true
    board.value = { name: raw.name, folderId: raw.folder_id, order: raw.display_order, width: raw.width, height: raw.height, settings: parsedSettings, backgroundAssetId: raw.background_asset_id, boardType: raw.board_type, archived: !!raw.archived_at }
    workspaceStore.openBoard(String(boardId), raw.name)
    watch(saveState, s => workspaceStore.setSaveState(s), { immediate: true })
    tiles.value = result.tiles.map(tile => ({ uuid: tile.uuid, kind: tile.kind, x: tile.x, y: tile.y, width: tile.width, height: tile.height, zIndex: tile.z_index, locked: !!tile.locked, data: JSON.parse(tile.data_json) }))
    workspaceStore.setActiveBoardTiles(result.tiles.map(t => t.kind))
    watch(tiles, t => workspaceStore.setActiveBoardTiles(t.map(x => x.kind)), { deep: true })
    assets.value = result.assets
    viewerPolicies.value = Object.fromEntries(result.tiles.map(tile => [tile.uuid, { visible: tile.visibility === 'viewer', summary: tile.viewer_summary }]))
    lastSaved = snapshot()
    await nextTick()
    // Normalize board size to viewport (runs after DOM is ready so clientWidth > 0)
    if (viewport.value && viewport.value.clientWidth > 0 && viewport.value.clientHeight > 0) {
      const { width: targetW, height: targetH } = boardSizeForViewport(viewport.value.clientWidth, viewport.value.clientHeight)
      const maxTileRight = result.tiles.length ? Math.max(...result.tiles.map((t: { x: number, width: number }) => t.x + t.width)) : 0
      const maxTileBottom = result.tiles.length ? Math.max(...result.tiles.map((t: { y: number, height: number }) => t.y + t.height)) : 0
      const safeW = Math.max(targetW, Math.ceil((maxTileRight + 100) / 20) * 20)
      const safeH = Math.max(targetH, Math.ceil((maxTileBottom + 100) / 20) * 20)
      if (board.value.width !== safeW || board.value.height !== safeH) {
        board.value.width = safeW
        board.value.height = safeH
        schedule()
      }
    }
    view.zoom = getMinZoom()
    center()
  }
  catch { error.value = t('boards.loadError') }
})
onBeforeUnmount(() => {
  clearTimeout(timer)
  window.removeEventListener('keydown', keydown)
  window.removeEventListener('beforeunload', beforeUnload)
})
</script>

<style scoped>
/* ── Page layout ───────────────────────────────────────── */
.board-page {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--dm-bg-base, #17151A);
  color: var(--dm-text-primary, rgba(240,230,215,0.92));
  user-select: none;
}

/* ── Top toolbar ───────────────────────────────────────── */
.board-toolbar {
  flex-shrink: 0;
  height: 48px;
  display: flex;
  align-items: center;
  padding: 0 8px;
  background: var(--dm-appbar-bg, rgba(23, 21, 26, 0.97));
  border-bottom: 1px solid var(--dm-appbar-border, rgba(155,113,58,0.30));
  backdrop-filter: blur(8px);
}
.tb-group { display: flex; align-items: center; gap: 4px; }
.tb-left { flex: 1; gap: 6px; }
.tb-center { flex: 2; justify-content: center; gap: 6px; }
.tb-right { flex: 1; justify-content: flex-end; gap: 4px; }
.board-title {
  font-size: 0.88rem;
  font-weight: 600;
  color: var(--dm-text-primary, rgba(240,230,215,0.90));
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.board-alert { flex-shrink: 0; margin: 4px 8px 0; }

/* ── Main: sidebar + canvas + inspector ────────────────── */
.board-main { flex: 1; min-height: 0; display: flex; overflow: hidden; }

/* ── Left sidebar ──────────────────────────────────────── */
.sidebar-slide-enter-active,
.sidebar-slide-leave-active { transition: width 0.2s ease, opacity 0.18s ease; overflow: hidden; }
.sidebar-slide-enter-from,
.sidebar-slide-leave-to { width: 0 !important; opacity: 0; }

.board-sidebar {
  width: 220px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  background: var(--dm-bg-surface, rgba(23, 20, 20, 0.98));
  border-right: 1px solid var(--dm-glass-border, rgba(198,154,80,0.14));
  overflow: hidden;
}
.sidebar-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px 8px;
  border-bottom: 1px solid var(--dm-glass-border, rgba(198,154,80,0.12));
  flex-shrink: 0;
}
.sidebar-title {
  font-size: 0.68rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.09em;
  color: var(--dm-accent, #C69A50);
  opacity: 0.70;
}
.sidebar-count {
  font-size: 0.72rem;
  color: var(--dm-text-secondary, rgba(220,210,195,0.55));
  background: var(--dm-accent-dim, rgba(198,154,80,0.08));
  padding: 1px 6px;
  border-radius: 8px;
}
.sidebar-toggle { border: 0; background: transparent; color: var(--dm-text-muted, rgba(220,210,195,.5)); cursor: pointer; display: inline-flex; align-items: center; padding: 2px; border-radius: 4px; }
.sidebar-toggle:hover { background: var(--dm-accent-dim, rgba(198,154,80,.12)); color: var(--dm-accent); }
.sidebar-list {
  flex: 1;
  overflow-y: auto;
  padding: 4px 0;
}
.sidebar-item {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 5px 12px;
  cursor: pointer;
  border-radius: 0;
  transition: background 0.1s;
}
.sidebar-item:hover { background: var(--dm-accent-dim, rgba(198,154,80,0.06)); }
.sidebar-item--active { background: var(--dm-accent-dim); }
.sidebar-item--active .sidebar-name { color: var(--dm-accent); }
.sidebar-item[draggable="true"] { cursor: grab; }
.sidebar-item--drag-over { background: var(--dm-accent-dim); border-top: 1px solid var(--dm-accent); }
.sidebar-item--fog { cursor: pointer; }
.sidebar-item--fog .sidebar-icon { color: var(--dm-accent, #C69A50); opacity: 0.70; }
.sidebar-drag-handle { color: var(--dm-text-muted, rgba(220,210,195,0.35)); flex-shrink: 0; cursor: grab; }
.sidebar-icon { color: var(--dm-text-secondary, rgba(220,210,195,0.50)); flex-shrink: 0; }
.sidebar-name {
  flex: 1;
  font-size: 0.8rem;
  color: var(--dm-text-secondary, rgba(220,210,195,0.70));
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.sidebar-vis { color: #55b88a; flex-shrink: 0; }
.sidebar-empty { padding: 12px; font-size: 0.78rem; color: var(--dm-text-secondary, rgba(220,210,195,0.40)); text-align: center; }

/* ── Canvas viewport ───────────────────────────────────── */
.board-viewport {
  flex: 1;
  overflow: hidden;
  position: relative;
  touch-action: none;
  cursor: grab;
}
.board-viewport:active { cursor: grabbing; }
.board-viewport.mode-select { cursor: default; outline: 2px solid color-mix(in srgb, var(--dm-accent, #c9a84c) 60%, transparent); outline-offset: -2px; }
.board-viewport.fog-cursor-paint { cursor: crosshair; }
.board-viewport.fog-cursor-paint:active { cursor: crosshair; }
.board-viewport.fog-cursor-erase { cursor: cell; }
.board-viewport.fog-cursor-erase:active { cursor: cell; }

/* ── Fog toolbar ──────────────────────────────────────────── */
.fog-toolbar {
  position: absolute;
  top: 12px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 1001;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  background: var(--dm-glass-bg, rgba(10, 12, 28, 0.88));
  backdrop-filter: blur(14px);
  border: 1px solid var(--dm-glass-border, rgba(201, 168, 76, 0.22));
  border-radius: 10px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(201, 168, 76, 0.08);
  pointer-events: all;
}
.fog-toolbar-title {
  font-family: 'Cinzel', Georgia, serif;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--dm-accent, #c9a84c);
  display: flex;
  align-items: center;
  white-space: nowrap;
}
.fog-brush-label {
  font-size: 11px;
  color: var(--dm-text-secondary, rgba(200, 210, 255, 0.6));
  white-space: nowrap;
}
.fog-toolbar-fade-enter-active,
.fog-toolbar-fade-leave-active { transition: opacity 0.15s ease, transform 0.15s ease; }
.fog-toolbar-fade-enter-from,
.fog-toolbar-fade-leave-to { opacity: 0; transform: translateX(-50%) translateY(-6px); }
.fog-slider-wrap {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 120px;
}
.fog-size-slider { flex: 1; }
.fog-spin-val {
  min-width: 22px;
  text-align: center;
  font-size: 13px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  padding: 0 2px;
}
.board-plane {
  position: absolute;
  left: 0;
  top: 0;
  transform-origin: 0 0;
  background: transparent !important;
}
.board-plane-bg {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  pointer-events: none;
  z-index: 0;
  user-select: none;
}
.board-plane-grid {
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background-repeat: repeat;
}
.board-plane-grid--dots {
  background-image: radial-gradient(circle, rgba(210,220,235,0.34) 1.25px, transparent 1.35px);
  background-size: 20px 20px;
}
.board-plane-grid--lines {
  background-image: linear-gradient(to right, rgba(210,220,235,0.20) 1px, transparent 1px), linear-gradient(to bottom, rgba(210,220,235,0.20) 1px, transparent 1px);
  background-size: 20px 20px;
}

/* ── Tiles ─────────────────────────────────────────────── */
.board-tile {
  position: absolute;
  z-index: 1;
  background: var(--dm-glass-bg, rgba(23, 20, 20, 0.82));
  border: 1px solid var(--dm-glass-border, rgba(198, 154, 80, 0.12));
  border-radius: var(--dm-radius-md, 10px);
  box-shadow: none;
  backdrop-filter: blur(8px);
  overflow: hidden;
  color: var(--dm-text-primary, #eee);
  transition: border-color 0.1s;
}
.board-tile.selected {
  border-color: var(--dm-accent, rgba(79, 195, 247, 0.8));
  box-shadow: 0 0 0 1px var(--dm-accent-dim, rgba(79, 195, 247, 0.3));
}
.board-tile.locked { border-style: dashed; opacity: 0.82; }

/* Image tile */
.board-tile.kind-image { background: transparent; border-color: rgba(255, 255, 255, 0.04); backdrop-filter: none; overflow: hidden; }
.board-tile.kind-image.selected { border-color: var(--dm-accent, rgba(79, 195, 247, 0.8)); border-style: solid; }
.board-tile.kind-image img { width: 100%; height: 100%; object-fit: contain; pointer-events: none; display: block; }
.tile-fog-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(135deg, rgba(10, 15, 30, 0.88), rgba(20, 25, 50, 0.82));
  pointer-events: none;
}

/* Zone tile */
.board-tile.kind-zone {
  background: var(--dm-accent-dim, rgba(79, 195, 247, 0.07));
  border: 2px dashed rgba(var(--dm-accent-rgb, 79, 195, 247), 0.35);
  border-radius: 8px;
  backdrop-filter: none;
  box-shadow: none;
}
.board-tile.kind-zone.selected { border-style: solid; border-color: var(--dm-accent, rgba(79, 195, 247, 0.7)); }
.tile-zone-wrap {
  width: 100%;
  height: 100%;
  border-radius: 6px;
  display: flex;
  align-items: flex-start;
  justify-content: flex-start;
  padding: 6px 8px;
  border: 2px dashed transparent;
}
.tile-zone-label, .tile-zone-input {
  font-size: 0.75rem;
  font-weight: 600;
  color: #7098cc;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  background: transparent;
  border: none;
  outline: none;
  padding: 0;
  width: 100%;
}

/* Label tile */
.board-tile.kind-label {
  background: var(--dm-glass-bg, rgba(23,20,20,0.82));
  backdrop-filter: blur(4px);
  border-radius: 6px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
  min-height: 36px;
}
.tile-label-wrap {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 6px 12px;
  border-radius: 5px;
  border: 1px solid transparent;
}
.tile-label-text, .tile-label-input {
  font-size: 0.88rem;
  font-weight: 700;
  color: #d0dcf0;
  text-align: center;
  background: transparent;
  border: none;
  outline: none;
  padding: 0;
  width: 100%;
}
.tile-label-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

/* Web tile */
.board-tile.kind-web {
  background: rgba(10, 14, 28, 0.95);
  border: 1px solid rgba(90, 150, 255, 0.15);
}
.tile-web-wrap {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  cursor: pointer;
}
.tile-web-icon { color: #5a96ff; flex-shrink: 0; }
.tile-web-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.tile-web-title, .tile-web-title-input {
  font-size: 0.82rem;
  font-weight: 600;
  color: #c0ccdc;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  background: transparent;
  border: none;
  outline: none;
  padding: 0;
  width: 100%;
}
.tile-web-url, .tile-web-url-input {
  font-size: 0.72rem;
  color: #566080;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  background: transparent;
  border: none;
  outline: none;
  padding: 0;
  width: 100%;
}
.tile-web-open { color: #3d5080; flex-shrink: 0; }

/* Fog brush preview canvas */
.fog-active-badge {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 7px;
  background: rgba(255, 165, 0, 0.14);
  border: 1px solid rgba(255, 165, 0, 0.35);
  border-radius: 20px;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: rgb(255, 165, 0);
  text-transform: uppercase;
  animation: fog-pulse 1.5s ease-in-out infinite;
}
@keyframes fog-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.65; }
}
.fog-layer-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 500;
}

.fog-preview-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 501;
}

/* Fog tile */
.board-tile.kind-fog {
  background: transparent;
  border: none;
  border-radius: 0;
  box-shadow: none;
  backdrop-filter: none;
  overflow: hidden;
}
.tile-fog-wrap {
  width: 100%;
  height: 100%;
  background: rgba(4, 5, 14, 0.96);
  background-image: radial-gradient(circle at 50% 50%, rgba(30, 35, 60, 0.7) 0%, transparent 70%);
  border: none;
  border-radius: 0;
}
.board-tile.kind-fog.selected { box-shadow: inset 0 0 0 2px var(--dm-accent); }

/* Drag grip (top-left dots) */
.tile-grip {
  position: absolute;
  top: 6px;
  left: 6px;
  width: 18px;
  height: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgba(255, 255, 255, 0.28);
  cursor: grab;
  z-index: 3;
  opacity: 0;
  transition: opacity 0.15s;
}
.board-tile.selected .tile-grip { opacity: 1; }
.tile-grip:hover { color: rgba(255, 255, 255, 0.65); }
.tile-grip:active { cursor: grabbing; }

/* Resize handle (bottom-right) */
.tile-resize {
  position: absolute;
  right: 0;
  bottom: 0;
  width: 18px;
  height: 18px;
  cursor: nwse-resize;
  z-index: 3;
  background: linear-gradient(135deg, transparent 50%, rgba(90, 150, 255, 0.5) 50%);
  border-radius: 0 0 10px 0;
  border: none;
  padding: 0;
}

/* Markdown tile content */
.tile-textarea {
  width: 100%;
  height: 100%;
  resize: none;
  padding: 16px 32px 20px 18px;
  background: transparent;
  color: #dde4f0;
  border: 0;
  outline: none;
  font-size: var(--tile-font-size, 15px);
  line-height: 1.6;
  font-family: system-ui, sans-serif;
}
.tile-textarea::placeholder { color: rgba(160, 175, 210, 0.38); }
.tile-empty { padding: 18px; font-size: var(--tile-font-size, 15px); color: rgba(160, 175, 210, 0.38); }
.tile-preview { height: 100%; overflow: auto; padding: 16px 18px; background: transparent; }
.tile-preview :deep(.md-editor-preview-wrapper) { padding: 0; background: transparent !important; }
.tile-preview :deep(.md-editor) { background: transparent !important; }
.tile-preview :deep(.md-editor-preview) { font-size: var(--tile-font-size, 15px); line-height: 1.6; background: transparent; }
.tile-preview :deep(.md-editor-preview > :first-child) { margin-top: 0; }

/* ── Inspector ─────────────────────────────────────────── */
.inspector-slide-enter-active,
.inspector-slide-leave-active { transition: width 0.2s ease, opacity 0.2s ease; overflow: hidden; }
.inspector-slide-enter-from,
.inspector-slide-leave-to { width: 0 !important; opacity: 0; }

.board-inspector {
  width: 264px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  background: var(--dm-glass-bg, rgba(10,12,28,0.92));
  border-left: 1px solid var(--dm-glass-border, rgba(201,168,76,0.14));
  overflow-y: auto;
  backdrop-filter: blur(12px);
  box-shadow: -4px 0 24px rgba(0,0,0,0.3);
}
.board-inspector::before {
  content: '';
  display: block;
  height: 2px;
  background: linear-gradient(90deg, var(--dm-accent, #c9a84c) 0%, transparent 100%);
  flex-shrink: 0;
}
.inspector-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px 8px;
  border-bottom: 1px solid color-mix(in srgb, var(--dm-accent, #c9a84c) 15%, transparent);
  background: color-mix(in srgb, var(--dm-accent, #c9a84c) 6%, transparent);
}
.inspector-title {
  font-family: 'Cinzel', Georgia, serif;
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--dm-accent, #c9a84c);
  display: flex;
  align-items: center;
}
.inspector-section-title {
  font-family: 'Cinzel', Georgia, serif;
  font-size: 0.62rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.14em;
  color: var(--dm-accent, #c9a84c);
  display: flex;
  align-items: center;
  padding-bottom: 5px;
  border-bottom: 1px solid color-mix(in srgb, var(--dm-accent, #c9a84c) 22%, transparent);
  margin-bottom: 4px;
  opacity: 0.9;
}
.inspector-block { display: flex; flex-direction: column; gap: 8px; padding: 10px 12px; }
.inspector-row { display: flex; align-items: center; gap: 6px; }
.inspector-bg-row { gap: 4px; }
.inspector-label { font-size: 0.75rem; color: var(--dm-text-secondary, rgba(200,210,255,0.6)); min-width: 68px; flex-shrink: 0; }
.inspector-color {
  width: 34px; height: 26px;
  border: 1.5px solid var(--dm-glass-border, rgba(201,168,76,0.18));
  border-radius: 6px; padding: 2px;
  background: rgba(255,255,255,0.04);
  cursor: pointer;
  transition: border-color 0.15s, transform 0.1s;
}
.inspector-color:hover { border-color: var(--dm-accent, #c9a84c); transform: scale(1.08); }
.inspector-val { font-size: 0.72rem; color: var(--dm-text-secondary, rgba(200,210,255,0.6)); margin-left: auto; font-weight: 600; }
.inspector-actions { display: flex; flex-direction: column; gap: 6px; }
.inspector-btn-row { display: flex; gap: 4px; flex-wrap: wrap; }
.inspector-divider { height: 1px; background: color-mix(in srgb, var(--dm-accent, #c9a84c) 10%, transparent); margin: 4px 0; }
.inspector-error { font-size: 0.75rem; color: #f0a070; }
.inspector-hint { font-size: 0.72rem; color: var(--dm-text-secondary, rgba(200,210,255,0.5)); }
.inspector-info-note {
  display: flex;
  align-items: flex-start;
  gap: 4px;
  font-size: 0.72rem;
  color: color-mix(in srgb, var(--dm-accent, #c9a84c) 90%, white);
  background: color-mix(in srgb, var(--dm-accent, #c9a84c) 8%, transparent);
  border: 1px solid color-mix(in srgb, var(--dm-accent, #c9a84c) 20%, transparent);
  border-radius: 4px;
  padding: 6px 8px;
  line-height: 1.4;
}
.flex-1 { flex: 1; }
.zorder-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px;
  width: 100%;
}
.zorder-btn {
  font-size: 0.7rem !important;
  letter-spacing: 0.01em !important;
}

/* ── Bottom bar ────────────────────────────────────────── */
.board-bottombar {
  flex-shrink: 0;
  height: 40px;
  display: flex;
  align-items: center;
  padding: 0 8px;
  background: var(--dm-appbar-bg, rgba(23, 21, 26, 0.98));
  border-top: 1px solid var(--dm-appbar-border, rgba(155,113,58,0.30));
  gap: 4px;
  backdrop-filter: blur(8px);
}
.bb-tools {
  display: flex;
  align-items: center;
  gap: 2px;
  padding-right: 4px;
  border-right: 1px solid var(--dm-glass-border, rgba(198,154,80,0.18));
  margin-right: 4px;
}
.bb-left, .bb-center, .bb-right { display: flex; align-items: center; gap: 2px; }
.bb-left { flex: 1; }
.bb-center { flex: 0 0 auto; }
.bb-right { flex: 1; justify-content: flex-end; }
.bb-sep { width: 1px; height: 16px; background: var(--dm-glass-border, rgba(198,154,80,0.18)); margin: 0 4px; flex-shrink: 0; }

/* ── Minimap ───────────────────────────────────────────── */
.board-minimap {
  position: absolute;
  bottom: 8px;
  right: 8px;
  z-index: 1000;
  background: var(--dm-glass-bg);
  border: 1px solid var(--dm-glass-border);
  border-radius: 6px;
  overflow: hidden;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.30);
  backdrop-filter: blur(8px);
  user-select: none;
}
.minimap-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 3px 6px;
  background: var(--dm-bg-surface, rgba(23, 20, 20, 0.98));
  border-bottom: 1px solid var(--dm-glass-border);
  gap: 6px;
}
.minimap-title {
  font-size: 0.65rem;
  font-weight: 600;
  color: var(--dm-text-secondary);
  text-transform: uppercase;
  letter-spacing: 0.06em;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 110px;
}
.minimap-toggle {
  background: none;
  border: none;
  padding: 0;
  cursor: pointer;
  color: rgba(140, 160, 220, 0.5);
  display: flex;
  align-items: center;
  flex-shrink: 0;
}
.minimap-toggle:hover { color: var(--dm-accent); }
.minimap-canvas {
  display: block;
  cursor: crosshair;
  width: 160px;
  height: 100px;
}

.save-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 0.72rem;
  padding: 2px 8px;
  border-radius: 10px;
  color: #7080a0;
}
.save-pill.saved { color: #55b88a; }
.save-pill.saving { color: #98aac8; }
.save-pill.saveFailed { color: #e08070; }
.zoom-pct { font-size: 0.75rem; color: #7080a0; min-width: 38px; text-align: center; }

/* ── Context menu ──────────────────────────────────────── */
.ctx-scrim { position: fixed; inset: 0; z-index: 9000; }
.ctx-menu {
  position: fixed;
  z-index: 9001;
  min-width: 200px;
  background: rgba(13, 17, 28, 0.98);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  box-shadow: 0 8px 36px rgba(0, 0, 0, 0.65), 0 2px 8px rgba(0, 0, 0, 0.35);
  backdrop-filter: blur(16px);
  padding: 4px;
}
.ctx-label {
  font-size: 0.68rem;
  color: #566080;
  padding: 4px 10px 2px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}
.ctx-group-label {
  font-size: 0.6rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--dm-accent, #c9a84c);
  padding: 5px 10px 2px;
  opacity: 0.75;
}
.ctx-sep { height: 1px; background: rgba(255, 255, 255, 0.07); margin: 3px 4px; }
.ctx-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 6px 10px;
  border: none;
  background: transparent;
  color: #bcc8dc;
  font-size: 0.82rem;
  text-align: left;
  cursor: pointer;
  border-radius: 5px;
  transition: background 0.1s;
}
.ctx-item:hover:not(:disabled) { background: rgba(90, 150, 255, 0.12); color: #d0dcf0; }
.ctx-item:disabled { opacity: 0.38; cursor: default; }
.ctx-item.ctx-danger { color: #e09080; }
.ctx-item.ctx-danger:hover { background: rgba(220, 70, 50, 0.14); color: #f0a090; }
.ctx-item.ctx-item--active { color: rgba(255,180,0,0.9); background: rgba(255,165,0,0.08); }
.ctx-item.ctx-item--active:hover { background: rgba(255,165,0,0.15); }

/* ── Context menu style panel ─────────────────────────── */
.ctx-style-section { padding: 6px 8px 4px; }
.ctx-style-row { display: flex; align-items: center; gap: 6px; margin-bottom: 5px; }
.ctx-style-label { font-size: 0.65rem; color: #8090b0; white-space: nowrap; min-width: 54px; }
.ctx-style-slider { flex: 1; height: 3px; accent-color: #5a96ff; cursor: pointer; }
.ctx-style-color { width: 26px; height: 20px; border: none; padding: 0; border-radius: 3px; cursor: pointer; background: none; }
.ctx-style-fs-input { width: 64px; font-size: 0.7rem; padding: 2px 5px; border-radius: 3px; border: 1px solid rgba(255,255,255,0.18); background: rgba(0,0,0,0.3); color: #c8d8f0; outline: none; text-align: center; }
.ctx-style-fs-input:focus { border-color: rgba(90,150,255,0.5); }
.ctx-style-toggles { gap: 4px; }
.ctx-style-toggle { display: flex; align-items: center; gap: 3px; font-size: 0.65rem; padding: 2px 6px; border-radius: 3px; border: 1px solid rgba(255,255,255,0.1); background: transparent; color: #7080a0; cursor: pointer; }
.ctx-style-toggle.active { background: rgba(90,150,255,0.18); border-color: rgba(90,150,255,0.4); color: #b0c8ff; }

/* ── Tile style classes ─────────────────────────────────── */
.board-tile { --tile-font-size: 14px; --tile-text-color: inherit; }
.tile-no-bg { background: transparent !important; backdrop-filter: none !important; }
.tile-no-bg .tile-markdown-wrap, .tile-no-bg .tile-label-wrap { background: transparent !important; }
.tile-no-border { border-color: transparent !important; box-shadow: none !important; }
.tile-no-border .tile-label-wrap, .tile-no-border .tile-zone-wrap { border-color: transparent !important; }
.kind-markdown .tile-textarea, .kind-markdown .tile-preview, .kind-label .tile-label-text, .kind-label .tile-label-input { font-size: var(--tile-font-size); color: var(--tile-text-color); }

/* ── Viewer dialog ─────────────────────────────────────── */
.viewer-iframe { display: block; width: 100%; height: 420px; border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 8px; background: #000; }
.viewer-warning { color: #ffd08a; font-size: 0.85rem; }
.viewer-connection { color: #7a8aaa; font-size: 0.8rem; }

/* ── PDF tile ──────────────────────────────────────────── */
.board-tile.kind-pdf { background: rgba(20, 24, 40, 0.9); border: 1px solid rgba(220, 70, 70, 0.3); border-radius: 8px; cursor: pointer; }
.tile-pdf-wrap { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; padding: 8px; color: #e09090; }
.tile-pdf-icon { opacity: 0.9; }
.tile-pdf-title { font-size: 0.8rem; font-weight: 500; text-align: center; color: #d0bebe; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 100%; }

/* ── Entity tiles ──────────────────────────────────────── */
.board-tile.kind-npc, .board-tile.kind-location, .board-tile.kind-item, .board-tile.kind-lore, .board-tile.kind-encounter {
  background: var(--dm-glass-bg, rgba(23,20,20,0.80));
  backdrop-filter: blur(6px);
  border: 1px solid var(--dm-glass-border, rgba(100, 140, 220, 0.3));
  border-radius: 8px;
  cursor: pointer;
}
.tile-entity-wrap { height: 100%; display: flex; flex-direction: column; padding: 8px; overflow: hidden; gap: 4px; }
.tile-entity-header { display: flex; align-items: center; gap: 4px; }
.tile-entity-icon { opacity: 0.7; }
.tile-entity-kind { font-size: 0.65rem; color: var(--dm-text-label, #7a90b8); text-transform: uppercase; letter-spacing: 0.06em; flex: 1; }
.tile-entity-open { opacity: 0.4; margin-left: auto; }
.tile-entity-open-button { margin-left: auto; color: var(--dm-accent, #c8d8f0); opacity: 0.9; padding: 4px; border-radius: 4px; }
.tile-entity-open-button:hover, .tile-entity-open-button:focus-visible { background: var(--dm-accent-dim, rgba(100,130,255,0.18)); outline: 1px solid currentColor; }
.tile-entity-body { display: flex; gap: 8px; align-items: flex-start; flex: 1; min-height: 0; }
.tile-entity-avatar { width: 48px; height: 48px; object-fit: cover; border-radius: 6px; flex-shrink: 0; }
.tile-entity-info { flex: 1; min-width: 0; }
.tile-entity-name { font-size: 0.88rem; font-weight: 700; color: var(--dm-accent, #c8d8f0); line-height: 1.3; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tile-entity-desc { font-size: 0.72rem; color: var(--dm-text-secondary, rgba(192, 210, 240, 0.6)); line-height: 1.4; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; margin-top: 2px; }
.tile-entity-footer { margin-top: auto; display: flex; justify-content: flex-end; }
.tile-entity-badge { font-size: 0.6rem; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: var(--dm-text-muted, rgba(150,165,220,0.5)); background: rgba(100,130,255,0.08); padding: 2px 6px; border-radius: 4px; }
.board-tile.kind-npc { border-color: rgba(140, 200, 140, 0.25); }
.board-tile.kind-location { border-color: rgba(200, 160, 100, 0.25); }
.board-tile.kind-item { border-color: rgba(200, 160, 220, 0.25); }
.board-tile.kind-lore { border-color: rgba(100, 180, 220, 0.25); }
.board-tile.kind-encounter { border-color: rgba(220, 100, 100, 0.25); }
.board-tile.kind-player { border-color: rgba(100, 180, 255, 0.25); }
.board-tile.kind-faction { border-color: rgba(255, 180, 100, 0.25); }
.board-tile.kind-monster { border-color: rgba(255, 100, 100, 0.25); }
.board-tile.selected { border-color: var(--dm-accent); }
/* Entity tile collapsed/circle mode */
.tile-entity-collapsed { width: 100%; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; cursor: pointer; }
.tile-entity-circle { width: calc(100% - 8px); aspect-ratio: 1; border-radius: 50%; overflow: hidden; border: 3px solid var(--dm-accent); box-shadow: 0 0 10px rgba(var(--dm-accent-rgb), 0.4), 0 2px 8px rgba(0,0,0,0.3); flex-shrink: 0; display: flex; align-items: center; justify-content: center; background: var(--dm-bg-surface); max-width: 72px; max-height: 72px; }
.tile-entity-circle-img { width: 100%; height: 100%; object-fit: cover; }
.tile-entity-circle-icon { opacity: 0.7; }
.tile-entity-circle-name { font-size: 9px; font-weight: 600; text-align: center; opacity: 0.8; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 0 2px; }
.tile-entity-hp { display: flex; flex-direction: column; gap: 2px; }
.tile-entity-hp-text { font-size: 9px; opacity: 0.7; }
/* Collapse toggle button */
.tile-entity-collapse-btn { position: absolute; top: 2px; left: 2px; width: 18px; height: 18px; border-radius: 3px; background: rgba(0,0,0,0.5); border: none; cursor: pointer; color: #fff; display: flex; align-items: center; justify-content: center; opacity: 0; transition: opacity 0.15s; z-index: 10; }
.board-tile:hover .tile-entity-collapse-btn { opacity: 1; }
/* Dice tile */
.tile-dice-wrap { width: 100%; height: 100%; display: flex; flex-direction: column; padding: 6px; overflow: hidden; gap: 5px; user-select: none; }
.tile-dice-tray { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 40px; }
.tile-dice-big-result { font-family: 'Cinzel', Georgia, serif; font-size: 2.4rem; font-weight: 700; line-height: 1; color: var(--dm-accent); text-shadow: 0 0 20px rgba(var(--dm-accent-rgb),0.5); }
.tile-dice-formula { font-size: 10px; opacity: 0.5; margin-top: 2px; }
.tile-dice-placeholder { display: flex; align-items: center; justify-content: center; }
.tile-dice-chips { display: flex; gap: 3px; flex-wrap: wrap; }
.tile-die-chip { font-family: 'Cinzel', Georgia, serif; font-size: 10px; font-weight: 600; padding: 2px 6px; border-radius: 12px; border: 1px solid rgba(var(--v-border-color),0.3); background: rgba(var(--v-theme-on-surface),0.05); color: rgba(var(--v-theme-on-surface),0.75); cursor: pointer; position: relative; transition: all 0.12s; }
.tile-die-chip:hover { background: rgba(var(--v-theme-primary),0.12); border-color: rgba(var(--v-theme-primary),0.5); }
.tile-die-chip--active { background: rgba(var(--v-theme-primary),0.2); border-color: rgb(var(--v-theme-primary)); color: rgb(var(--v-theme-primary)); }
.tile-die-count { position: absolute; top: -4px; right: -4px; background: rgb(var(--v-theme-primary)); color: #fff; font-size: 8px; min-width: 12px; height: 12px; border-radius: 6px; display: flex; align-items: center; justify-content: center; padding: 0 2px; font-family: system-ui, sans-serif; }
.tile-dice-roll-row { display: flex; align-items: center; gap: 5px; }
.tile-dice-mod { display: flex; align-items: center; gap: 3px; }
.tile-die-mod-btn { width: 18px; height: 18px; border-radius: 4px; border: 1px solid rgba(var(--v-border-color),0.3); background: rgba(var(--v-theme-on-surface),0.05); color: rgba(var(--v-theme-on-surface),0.7); cursor: pointer; display: flex; align-items: center; justify-content: center; font-size: 12px; line-height: 1; }
.tile-die-mod-btn:hover { background: rgba(var(--v-theme-primary),0.12); }
.tile-die-mod-val { font-size: 11px; min-width: 24px; text-align: center; color: var(--dm-accent); font-weight: 600; }
.tile-dice-roll-btn { flex: 1; background: rgba(var(--dm-accent-rgb),0.15); border: 1px solid rgba(var(--dm-accent-rgb),0.4); cursor: pointer; color: var(--dm-accent); padding: 4px 8px; border-radius: 4px; font-size: 11px; font-weight: 600; display: flex; align-items: center; justify-content: center; gap: 4px; transition: background 0.12s; }
.tile-dice-roll-btn:hover:not(:disabled) { background: rgba(var(--dm-accent-rgb),0.28); }
.tile-dice-roll-btn:disabled { opacity: 0.35; cursor: not-allowed; }
/* ── Selection toolbar ──────────────────────────────── */
.selection-toolbar {
  position: absolute;
  display: flex;
  align-items: center;
  background: rgba(18, 24, 38, 0.95);
  border: 1px solid rgba(90, 150, 255, 0.4);
  border-radius: 6px;
  padding: 2px 4px;
  gap: 2px;
  pointer-events: all;
  z-index: 100;
  backdrop-filter: blur(4px);
  box-shadow: 0 2px 8px rgba(0,0,0,0.5);
}
.sel-tb-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: none;
  background: transparent;
  color: #9ab4d4;
  border-radius: 4px;
  cursor: pointer;
  transition: background 0.1s, color 0.1s;
}
.sel-tb-btn:hover { background: var(--dm-accent-dim); color: var(--dm-accent); }
.sel-tb-btn.sel-tb-danger:hover { background: rgba(220, 80, 80, 0.15); color: #f07070; }
.sel-tb-sep { width: 1px; height: 20px; background: rgba(90, 150, 255, 0.2); margin: 0 2px; }
</style>
