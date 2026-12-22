<template>
  <div>
    <v-progress-linear v-if="store.loading" indeterminate class="mb-3" />

    <!-- No template assigned -->
    <div v-else-if="!store.template" class="text-center py-8">
      <v-icon icon="mdi-clipboard-list-outline" size="48" color="grey" class="mb-4" />
      <p class="text-body-large text-medium-emphasis mb-2">{{ $t('entityStats.noTemplate') }}</p>

      <template v-if="!readonly || quickAttributes">
        <p class="text-body-medium text-medium-emphasis mb-6">{{ $t('entityStats.noTemplateHint') }}</p>

        <div class="d-flex justify-center align-center ga-3 mb-4">
          <v-select
            v-model="selectedTemplateId"
            :items="templateItems"
            :label="$t('entityStats.selectTemplate')"
            variant="outlined"
            density="compact"
            hide-details
            style="max-width: 350px;"
          />
          <v-btn
            color="primary"
            :disabled="!selectedTemplateId"
            :loading="store.saving"
            @click="assignTemplate"
          >
            {{ $t('entityStats.assignTemplate') }}
          </v-btn>
        </div>

        <!-- Show locked system notice if campaign has a game system; otherwise show presets -->
        <template v-if="campaignStore.gameSystem && campaignStore.gameSystem.id !== 'generic'">
          <div class="d-flex align-center justify-center ga-2 mt-4 text-body-small text-medium-emphasis">
            <v-icon size="16" icon="mdi-lock-outline" />
            <span>{{ $t('entityStats.systemLocked', { system: campaignStore.gameSystem.name }) }}</span>
            <v-btn
              size="x-small"
              variant="tonal"
              color="primary"
              :loading="!!creatingPreset"
              @click="createFromPreset(campaignStore.gameSystem!.id)"
            >
              {{ $t('entityStats.applySystem') }}
            </v-btn>
          </div>
        </template>
        <template v-else>
          <div class="text-body-small text-medium-emphasis my-3">— {{ $t('common.or') }} —</div>
          <p class="text-body-small text-medium-emphasis mb-3">{{ $t('entityStats.quickStartLabel', 'Quick start with a system:') }}</p>
          <div class="d-flex flex-wrap justify-center ga-2 mb-4">
            <v-btn
              v-for="preset in BUILTIN_PRESETS"
              :key="preset.key"
              size="small"
              variant="tonal"
              color="primary"
              :prepend-icon="preset.icon"
              :loading="creatingPreset === preset.key"
              @click="createFromPreset(preset.key)"
            >
              {{ preset.label }}
            </v-btn>
          </div>
        </template>

        <NuxtLink to="/reference-data" class="text-body-small text-medium-emphasis">
          {{ $t('entityStats.createTemplateLink') }}
        </NuxtLink>
      </template>
    </div>

    <!-- Template assigned -->
    <template v-else>
      <!-- Header -->
      <div class="d-flex align-center ga-2 mb-4">
        <v-icon icon="mdi-clipboard-list-outline" size="small" />
        <span class="text-title-medium font-weight-medium">{{ store.template.name }}</span>
        <v-chip v-if="store.template.system_key" size="x-small" variant="tonal" color="primary">
          {{ store.template.system_key }}
        </v-chip>
        <v-spacer />
        <template v-if="!readonly && !(campaignStore.gameSystem && campaignStore.gameSystem.id !== 'generic')">
          <v-btn
            icon="mdi-swap-horizontal"
            variant="text"
            size="small"
            @click="showChangeDialog = true"
          >
            <v-icon>mdi-swap-horizontal</v-icon>
            <v-tooltip activator="parent" location="bottom">{{ $t('entityStats.changeTemplate') }}</v-tooltip>
          </v-btn>
          <v-btn
            icon="mdi-delete"
            variant="text"
            size="small"
            color="error"
            @click="showRemoveDialog = true"
          >
            <v-icon>mdi-delete</v-icon>
            <v-tooltip activator="parent" location="bottom">{{ $t('entityStats.removeTemplate') }}</v-tooltip>
          </v-btn>
        </template>
      </div>

      <!-- Groups -->
      <div v-for="group in store.template.groups" :key="group.id" class="mb-4">
        <v-card variant="outlined">
          <v-card-title class="text-title-small py-2 px-4">
            {{ resolveLabel(group.name) }}
            <v-chip size="x-small" variant="tonal" class="ml-2">
              {{ $t(`statTemplates.groups.types.${group.group_type}`, group.group_type) }}
            </v-chip>
          </v-card-title>
          <v-divider />
          <v-card-text class="pa-3">
            <!-- Attributes: D&D Beyond-inspired stat band -->
            <div v-if="group.group_type === 'attributes'" class="stat-band">
              <div
                v-for="f in group.fields"
                :key="f.id"
                class="stat-band-cell"
                :class="{ 'stat-band-cell--wide': f.field_type === 'textarea' }"
              >
                <div class="stat-name">{{ resolveAbbrevLabel(resolveLabel(f.label)) }}</div>
                <!-- Number with modifier badge -->
                <template v-if="f.field_type === 'number'">
                  <!-- Quick-edit input (read-only parent allows quick attr editing) -->
                  <input
                    v-if="readonly && quickAttributes"
                    class="quick-attribute-score stat-score-input"
                    type="number"
                    step="1"
                    :value="getNumberParsed(f.name).value"
                    :aria-label="resolveLabel(f.label)"
                    :disabled="quickSaving"
                    @change="saveQuickAttribute(f, $event)"
                  />
                  <!-- Readonly display -->
                  <div v-else-if="readonly" class="stat-score">{{ getNumberParsed(f.name).value }}</div>
                  <!-- Edit mode: click-to-edit inline; modifier is ALWAYS auto-computed -->
                  <template v-else>
                    <input
                      v-if="editingCell === f.name"
                      class="stat-score-input"
                      type="number"
                      step="1"
                      :value="getNumberParsed(f.name).value"
                      :aria-label="resolveLabel(f.label)"
                      @change="onAttributeScoreChange(f, $event)"
                      @blur="editingCell = null"
                      @keydown.enter.prevent="($event.target as HTMLInputElement).blur()"
                      @keydown.escape="editingCell = null"
                    />
                    <div
                      v-else
                      class="stat-score stat-score--editable"
                      :title="$t('common.clickToEdit')"
                      @click="editingCell = f.name"
                    >{{ getNumberParsed(f.name).value }}</div>
                  </template>
                  <!-- Modifier badge — always auto-computed, never manually editable -->
                  <div
                    class="stat-modifier-badge"
                    :class="f.has_modifier ? getModifierClass(computedDisplayModifier(f)) : 'stat-modifier-badge--neutral'"
                  >
                    {{ f.has_modifier ? formatModifier(computedDisplayModifier(f)) : '+0' }}
                  </div>
                </template>
                <!-- String -->
                <template v-else-if="f.field_type === 'string'">
                  <div v-if="readonly" class="stat-score-text">{{ store.localValues[f.name] || '—' }}</div>
                  <v-text-field v-else :model-value="String(store.localValues[f.name] ?? '')" variant="outlined" density="compact" hide-details @update:model-value="(v: string) => store.setFieldValue(f.name, v)" />
                </template>
                <!-- Textarea -->
                <template v-else-if="f.field_type === 'textarea'">
                  <div v-if="readonly" class="stat-score-text" style="white-space: pre-wrap; max-height: 120px; overflow-y: auto; font-size: 0.85rem;">{{ store.localValues[f.name] || '—' }}</div>
                  <v-textarea v-else :model-value="String(store.localValues[f.name] ?? '')" variant="outlined" density="compact" hide-details rows="3" auto-grow max-rows="8" @update:model-value="(v: string) => store.setFieldValue(f.name, v)" />
                </template>
                <!-- Boolean -->
                <template v-else-if="f.field_type === 'boolean'">
                  <v-checkbox :model-value="!!store.localValues[f.name]" hide-details density="compact" class="d-flex justify-center mt-0 pt-0" @update:model-value="(v: boolean | null) => onToggleBoolean(f.name, !!v)" />
                </template>
                <!-- Resource -->
                <template v-else-if="f.field_type === 'resource'">
                  <div class="d-flex align-center justify-center ga-1 mt-1">
                    <v-btn icon="mdi-minus" size="x-small" variant="tonal" density="compact" @click="onResourceCurrentChange(f.name, Math.max(0, getResource(f.name).current - 1))" />
                    <span class="stat-score" style="font-size:1.5rem">{{ getResource(f.name).current }}</span>
                    <v-btn icon="mdi-plus" size="x-small" variant="tonal" density="compact" @click="onResourceCurrentChange(f.name, Math.min(getResource(f.name).max || 999, getResource(f.name).current + 1))" />
                  </div>
                  <div class="stat-modifier-badge stat-modifier-badge--neutral">/ {{ getResource(f.name).max }}</div>
                  <v-progress-linear v-if="getResource(f.name).max" :model-value="getResourcePct(f.name)" :color="getResourceColor(f.name)" height="3" rounded class="mt-2" style="width:100%" />
                </template>
              </div>
            </div>

            <!-- Resources: wider cards -->
            <v-row v-else-if="group.group_type === 'resources'" dense>
              <v-col
                v-for="f in group.fields"
                :key="f.id"
                :cols="f.field_type === 'textarea' ? 12 : 12"
                :sm="f.field_type === 'textarea' ? 12 : 6"
                :md="f.field_type === 'textarea' ? 12 : 4"
              >
                <div class="pa-3 rounded stat-cell">
                  <div class="text-body-small text-medium-emphasis mb-1">{{ resolveLabel(f.label) }}</div>
                  <!-- Resource -->
                  <template v-if="f.field_type === 'resource'">
                    <template v-if="readonly">
                      <div class="resource-block">
                        <div class="d-flex align-center ga-2">
                          <v-btn icon="mdi-minus" size="x-small" variant="tonal" density="compact" @click="onResourceCurrentChange(f.name, Math.max(0, getResource(f.name).current - 1))" />
                          <v-text-field
                            :model-value="getResource(f.name).current"
                            type="number"
                            variant="outlined"
                            density="compact"
                            hide-details
                            :label="$t('entityStats.current')"
                            style="max-width: 90px;"
                            @update:model-value="(v: string) => onResourceCurrentChange(f.name, Number(v) || 0)"
                          />
                          <span class="text-body-medium text-medium-emphasis">/ {{ getResource(f.name).max }}</span>
                          <v-btn icon="mdi-plus" size="x-small" variant="tonal" density="compact" @click="onResourceCurrentChange(f.name, Math.min(getResource(f.name).max || 999, getResource(f.name).current + 1))" />
                        </div>
                      </div>
                    </template>
                    <template v-else>
                      <div class="d-flex ga-2">
                        <v-text-field
                          :model-value="getResource(f.name).current"
                          type="number"
                          variant="outlined"
                          density="compact"
                          hide-details
                          :label="$t('entityStats.current')"
                          @update:model-value="(v: string) => store.setResourceValue(f.name, Number(v) || 0, getResource(f.name).max)"
                        />
                        <v-text-field
                          :model-value="getResource(f.name).max"
                          type="number"
                          variant="outlined"
                          density="compact"
                          hide-details
                          :label="$t('entityStats.max')"
                          @update:model-value="(v: string) => store.setResourceValue(f.name, getResource(f.name).current, Number(v) || 0)"
                        />
                      </div>
                    </template>
                    <v-progress-linear
                      v-if="getResource(f.name).max"
                      :model-value="getResourcePct(f.name)"
                      :color="getResourceColor(f.name)"
                      height="4"
                      rounded
                      class="mt-2"
                    />
                  </template>
                  <!-- Number -->
                  <template v-else-if="f.field_type === 'number'">
                    <template v-if="readonly">
                      <div class="text-headline-small font-weight-bold">{{ getNumberParsed(f.name).value || '—' }}</div>
                      <div v-if="f.has_modifier" class="mt-1">
                        <v-chip size="small" variant="tonal">{{ formatModifier(getNumberParsed(f.name).modifier) }}</v-chip>
                      </div>
                    </template>
                    <template v-else>
                      <v-text-field
                        :model-value="getNumberParsed(f.name).value"
                        type="number"
                        variant="outlined"
                        density="compact"
                        hide-details
                        class="centered-input"
                        @update:model-value="(v: string) => onNumberChange(f, Number(v) || 0, getNumberParsed(f.name).modifier)"
                      />
                      <v-text-field
                        v-if="f.has_modifier"
                        :model-value="getNumberParsed(f.name).modifier"
                        type="number"
                        variant="outlined"
                        density="compact"
                        hide-details
                        :label="$t('entityStats.modifier')"
                        class="centered-input mt-2"
                        @update:model-value="(v: string) => onModifierChange(f, getNumberParsed(f.name).value, Number(v) || 0)"
                      />
                    </template>
                  </template>
                  <!-- Boolean -->
                  <template v-else-if="f.field_type === 'boolean'">
                    <v-checkbox
                      :model-value="!!store.localValues[f.name]"
                      hide-details
                      density="compact"
                      @update:model-value="(v: boolean | null) => onToggleBoolean(f.name, !!v)"
                    />
                  </template>
                  <!-- String -->
                  <template v-else-if="f.field_type === 'string'">
                    <div v-if="readonly" class="text-body-large">{{ store.localValues[f.name] || '—' }}</div>
                    <v-text-field
                      v-else
                      :model-value="String(store.localValues[f.name] ?? '')"
                      variant="outlined"
                      density="compact"
                      hide-details
                      @update:model-value="(v: string) => store.setFieldValue(f.name, v)"
                    />
                  </template>
                  <!-- Textarea -->
                  <template v-else-if="f.field_type === 'textarea'">
                    <div v-if="readonly" class="text-body-medium" style="white-space: pre-wrap; max-height: 200px; overflow-y: auto">{{ store.localValues[f.name] || '—' }}</div>
                    <v-textarea
                      v-else
                      :model-value="String(store.localValues[f.name] ?? '')"
                      variant="outlined"
                      density="compact"
                      hide-details
                      rows="3"
                      auto-grow
                      max-rows="8"
                      @update:model-value="(v: string) => store.setFieldValue(f.name, v)"
                    />
                  </template>
                </div>
              </v-col>
            </v-row>

            <!-- All other types: compact rows -->
            <div v-else>
              <div
                v-for="f in group.fields"
                :key="f.id"
                class="d-flex align-center ga-3 py-2 px-2 rounded field-row"
              >
                <span class="text-body-medium font-weight-medium" style="min-width: 140px;">
                  {{ resolveLabel(f.label) }}
                </span>
                <!-- Number -->
                <template v-if="f.field_type === 'number'">
                  <template v-if="readonly">
                    <span class="text-body-large font-weight-bold">{{ getNumberParsed(f.name).value || '—' }}</span>
                    <v-chip v-if="f.has_modifier" size="small" variant="tonal">
                      {{ formatModifier(getNumberParsed(f.name).modifier) }}
                    </v-chip>
                  </template>
                  <template v-else>
                    <v-text-field
                      :model-value="getNumberParsed(f.name).value"
                      type="number"
                      variant="outlined"
                      density="compact"
                      hide-details
                      class="centered-input"
                      style="max-width: 100px;"
                      @update:model-value="(v: string) => onNumberChange(f, Number(v) || 0, getNumberParsed(f.name).modifier)"
                    />
                    <v-text-field
                      v-if="f.has_modifier"
                      :model-value="getNumberParsed(f.name).modifier"
                      type="number"
                      variant="outlined"
                      density="compact"
                      hide-details
                      :label="$t('entityStats.modifier')"
                      class="centered-input"
                      style="max-width: 80px;"
                      @update:model-value="(v: string) => onModifierChange(f, getNumberParsed(f.name).value, Number(v) || 0)"
                    />
                  </template>
                </template>
                <!-- String -->
                <template v-else-if="f.field_type === 'string'">
                  <span v-if="readonly" class="text-body-medium">{{ store.localValues[f.name] || '—' }}</span>
                  <v-text-field
                    v-else
                    :model-value="String(store.localValues[f.name] ?? '')"
                    variant="outlined"
                    density="compact"
                    hide-details
                    class="flex-grow-1"
                    @update:model-value="(v: string) => store.setFieldValue(f.name, v)"
                  />
                </template>
                <!-- Textarea -->
                <template v-else-if="f.field_type === 'textarea'">
                  <div v-if="readonly" class="text-body-medium flex-grow-1" style="white-space: pre-wrap; max-height: 200px; overflow-y: auto">{{ store.localValues[f.name] || '—' }}</div>
                  <v-textarea
                    v-else
                    :model-value="String(store.localValues[f.name] ?? '')"
                    variant="outlined"
                    density="compact"
                    hide-details
                    rows="3"
                    auto-grow
                    max-rows="8"
                    class="flex-grow-1"
                    @update:model-value="(v: string) => store.setFieldValue(f.name, v)"
                  />
                </template>
                <!-- Boolean -->
                <template v-else-if="f.field_type === 'boolean'">
                  <v-checkbox
                    :model-value="!!store.localValues[f.name]"
                    hide-details
                    density="compact"
                    @update:model-value="(v: boolean | null) => onToggleBoolean(f.name, !!v)"
                  />
                </template>
                <!-- Resource -->
                <template v-else-if="f.field_type === 'resource'">
                  <template v-if="readonly">
                    <div class="d-flex align-center ga-2">
                      <v-text-field
                        :model-value="getResource(f.name).current"
                        type="number"
                        variant="outlined"
                        density="compact"
                        hide-details
                        :label="$t('entityStats.current')"
                        style="max-width: 80px;"
                        @update:model-value="(v: string) => onResourceCurrentChange(f.name, Number(v) || 0)"
                      />
                      <span class="text-body-medium text-medium-emphasis">/ {{ getResource(f.name).max }}</span>
                    </div>
                  </template>
                  <template v-else>
                    <div class="d-flex ga-2" style="max-width: 240px;">
                      <v-text-field
                        :model-value="getResource(f.name).current"
                        type="number"
                        variant="outlined"
                        density="compact"
                        hide-details
                        :label="$t('entityStats.current')"
                        @update:model-value="(v: string) => store.setResourceValue(f.name, Number(v) || 0, getResource(f.name).max)"
                      />
                      <v-text-field
                        :model-value="getResource(f.name).max"
                        type="number"
                        variant="outlined"
                        density="compact"
                        hide-details
                        :label="$t('entityStats.max')"
                        @update:model-value="(v: string) => store.setResourceValue(f.name, getResource(f.name).current, Number(v) || 0)"
                      />
                    </div>
                  </template>
                </template>
              </div>
            </div>
          </v-card-text>
        </v-card>
      </div>

      <!-- Character Sheet Section -->
      <v-divider class="my-4" />
      <div class="d-flex align-center ga-2 mb-3">
        <v-icon icon="mdi-file-pdf-box" size="small" />
        <span class="text-title-small">{{ $t('entityStats.characterSheet') }}</span>
        <v-spacer />
        <template v-if="!readonly">
          <v-btn
            v-if="entityType === 'player' && store.characterSheets.length > 0"
            size="small"
            variant="tonal"
            color="primary"
            prepend-icon="mdi-file-import"
            :loading="importingPdf"
            @click="triggerPdfImport"
          >
            {{ $t('entityStats.importFromPdf') }}
          </v-btn>
          <v-btn
            size="small"
            variant="text"
            :prepend-icon="store.characterSheets.length > 0 ? 'mdi-swap-horizontal' : 'mdi-upload'"
            :loading="uploadingPdf"
            @click="triggerPdfUpload"
          >
            {{ store.characterSheets.length > 0 ? $t('entityStats.replaceCharacterSheet') : $t('entityStats.uploadCharacterSheet') }}
          </v-btn>
          <input
            ref="pdfFileInput"
            type="file"
            accept="application/pdf"
            style="display: none"
            @change="handlePdfUpload"
          />
          <input
            ref="pdfImportInput"
            type="file"
            accept="application/pdf"
            style="display: none"
            @change="handlePdfImport"
          />
        </template>
      </div>

      <template v-if="store.characterSheets.length > 0">
        <v-card v-for="sheet in store.characterSheets" :key="sheet.id" variant="outlined" class="mb-3">
          <v-card-title class="d-flex align-center text-title-small py-2 px-4">
            <v-icon icon="mdi-file-pdf-box" color="error" class="mr-2" size="small" />
            {{ sheet.title }}
            <v-spacer />
            <v-btn icon="mdi-eye" variant="text" size="x-small" @click="previewPdf(sheet)">
              <v-icon>mdi-eye</v-icon>
              <v-tooltip activator="parent" location="bottom">{{ $t('documents.previewPdf') }}</v-tooltip>
            </v-btn>
            <v-btn icon="mdi-download" variant="text" size="x-small" @click="downloadPdf(sheet)">
              <v-icon>mdi-download</v-icon>
              <v-tooltip activator="parent" location="bottom">{{ $t('common.download') }}</v-tooltip>
            </v-btn>
            <v-btn v-if="!readonly" icon="mdi-delete" variant="text" size="x-small" color="error" @click="deleteSheet(sheet)">
              <v-icon>mdi-delete</v-icon>
              <v-tooltip activator="parent" location="bottom">{{ $t('common.delete') }}</v-tooltip>
            </v-btn>
          </v-card-title>
        </v-card>
      </template>
      <div v-else class="text-center text-medium-emphasis py-4">
        {{ $t('entityStats.noCharacterSheet') }}
      </div>
    </template>

    <!-- PDF Preview Dialog -->
    <v-dialog v-model="showPdfPreview" max-width="1200" scrollable>
      <v-card>
        <v-card-title class="d-flex align-center">
          <v-icon icon="mdi-file-pdf-box" class="mr-2" />
          {{ viewingPdf?.title }}
          <v-spacer />
          <v-btn icon="mdi-close" variant="text" @click="showPdfPreview = false" />
        </v-card-title>
        <v-divider />
        <v-card-text style="height: 80vh; overflow-y: auto">
          <ClientOnly>
            <VuePdfEmbed
              v-if="viewingPdf?.file_path"
              :source="`/documents/${viewingPdf.file_path}`"
              class="pdf-viewer"
            />
          </ClientOnly>
        </v-card-text>
        <v-divider />
        <v-card-actions>
          <v-spacer />
          <v-btn prepend-icon="mdi-download" color="primary" variant="text" @click="downloadPdf(viewingPdf!)">
            {{ $t('common.download') }}
          </v-btn>
          <v-btn variant="text" @click="showPdfPreview = false">
            {{ $t('common.close') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Change Template Dialog -->
    <v-dialog v-model="showChangeDialog" max-width="500">
      <v-card>
        <v-card-title>{{ $t('entityStats.changeTemplate') }}</v-card-title>
        <v-card-text>
          <p class="mb-4">{{ $t('entityStats.changeTemplateConfirm') }}</p>
          <v-select
            v-model="changeTemplateId"
            :items="changeTemplateItems"
            :label="$t('entityStats.selectTemplate')"
            variant="outlined"
            density="compact"
            hide-details
          />
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="showChangeDialog = false">
            {{ $t('common.cancel') }}
          </v-btn>
          <v-btn color="primary" :disabled="!changeTemplateId" :loading="store.saving" @click="confirmChangeTemplate">
            {{ $t('entityStats.changeTemplate') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Remove Template Dialog -->
    <v-dialog v-model="showRemoveDialog" max-width="400">
      <v-card>
        <v-card-title>{{ $t('entityStats.removeTemplate') }}</v-card-title>
        <v-card-text>{{ $t('entityStats.removeTemplateConfirm') }}</v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="showRemoveDialog = false">
            {{ $t('common.cancel') }}
          </v-btn>
          <v-btn color="error" :loading="store.saving" @click="removeStats">
            {{ $t('common.delete') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- PDF Import Preview Dialog -->
    <v-dialog v-model="showImportDialog" max-width="600" scrollable>
      <v-card>
        <v-card-title class="d-flex align-center pa-4">
          <v-icon icon="mdi-file-import" class="mr-2" color="primary" />
          {{ $t('entityStats.importFromPdf') }}
        </v-card-title>
        <v-divider />
        <v-card-text style="max-height: 60vh">
          <div v-if="importPreview && Object.keys(importPreview).length > 0">
            <p class="text-body-2 text-medium-emphasis mb-3">{{ $t('entityStats.importPreviewDesc') }}</p>
            <v-list density="compact" lines="one">
              <v-list-item
                v-for="(value, key) in importPreview"
                :key="key"
                :title="String(key)"
                :subtitle="JSON.stringify(value)"
              >
                <template #prepend>
                  <v-icon icon="mdi-check-circle" color="success" size="small" class="mr-2" />
                </template>
              </v-list-item>
            </v-list>
          </div>
          <div v-else class="text-center py-8 text-medium-emphasis">
            <v-icon icon="mdi-alert-circle-outline" size="48" class="mb-2" />
            <div>{{ $t('entityStats.importNoFields') }}</div>
          </div>
        </v-card-text>
        <v-divider />
        <v-card-actions class="pa-4">
          <span class="text-caption text-medium-emphasis">{{ $t('entityStats.importHpNote') }}</span>
          <v-spacer />
          <v-btn variant="text" @click="showImportDialog = false">{{ $t('common.cancel') }}</v-btn>
          <v-btn
            color="primary"
            variant="tonal"
            :disabled="!importPreview || Object.keys(importPreview).length === 0"
            :loading="applyingImport"
            @click="applyImport"
          >
            {{ $t('entityStats.applyImport') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup lang="ts">
import type { StatTemplateField, StatResourceValue, StatNumberWithModifier } from '~~/types/stat-template'
import { useSnackbarStore } from '~/stores/snackbar'
import { quickAttributeValue } from '~/utils/quick-attribute-values'
import { useEntityStatsStore } from '~/stores/entityStats'
import { useStatTemplatesStore } from '~/stores/statTemplates'

const VuePdfEmbed = defineAsyncComponent(() => import('vue-pdf-embed'))

interface DocumentInfo {
  id: number
  title: string
  file_path?: string
}

const props = defineProps<{
  entityId: number
  readonly?: boolean
  quickAttributes?: boolean
  entityType?: 'npc' | 'player' | string
}>()

const emit = defineEmits<{
  changed: []
}>()

const { t } = useI18n()
const store = useEntityStatsStore()
const templatesStore = useStatTemplatesStore()
const snackbarStore = useSnackbarStore()
const { showUploadError, showDownloadError } = useErrorHandler()
const campaignStore = useCampaignStore()

// Local UI state
const quickSaving = ref(false)
const selectedTemplateId = ref<number | null>(null)
const showChangeDialog = ref(false)
const changeTemplateId = ref<number | null>(null)
const showRemoveDialog = ref(false)
const uploadingPdf = ref(false)
const pdfFileInput = ref<HTMLInputElement | null>(null)
const showPdfPreview = ref(false)
const viewingPdf = ref<DocumentInfo | null>(null)

// PDF Import state
const importingPdf = ref(false)
const applyingImport = ref(false)
const showImportDialog = ref(false)
const importPreview = ref<Record<string, unknown> | null>(null)
const pdfImportInput = ref<HTMLInputElement | null>(null)

const templateItems = computed(() =>
  templatesStore.templates.map(tmpl => ({
    value: tmpl.id,
    title: tmpl.name,
  })),
)

// Same list but without the currently active template (for change dialog)
const changeTemplateItems = computed(() =>
  templateItems.value.filter(item => item.value !== store.template?.id),
)

// Dirty check: are there unsaved value changes?
const isDirty = computed(() => {
  if (!store.stats) return false
  return JSON.stringify(store.localValues) !== JSON.stringify(store.stats.values)
})

// ============================================================================
// Expose saveStats so the parent dialog can call it on save
// ============================================================================
async function saveStats() {
  if (!isDirty.value) return
  await store.saveValues()
}

defineExpose({ saveStats, isDirty })

// ============================================================================
// Value helpers
// ============================================================================
function getNumberParsed(fieldName: string): { value: number, modifier: number } {
  const val = store.localValues[fieldName]
  if (val && typeof val === 'object' && 'value' in val) {
    const obj = val as StatNumberWithModifier
    return { value: obj.value ?? 0, modifier: obj.modifier ?? 0 }
  }
  return { value: val != null ? Number(val) : 0, modifier: 0 }
}

function getResource(fieldName: string): StatResourceValue {
  const val = store.localValues[fieldName]
  if (val && typeof val === 'object' && 'current' in val) {
    return val as StatResourceValue
  }
  return { current: 0, max: 0 }
}

function getResourcePct(fieldName: string): number {
  const res = getResource(fieldName)
  return res.max ? Math.min(100, Math.max(0, (res.current / res.max) * 100)) : 0
}

function getResourceColor(fieldName: string): string {
  const pct = getResourcePct(fieldName)
  return pct > 50 ? 'success' : pct > 25 ? 'warning' : 'error'
}

function resolveLabel(label: string): string {
  return label.startsWith('statPresets.') ? t(label) : label
}

function formatModifier(mod: number): string {
  return mod >= 0 ? `+${mod}` : String(mod)
}

// ============================================================================
// Field change handlers
// ============================================================================
async function saveQuickAttribute(field: StatTemplateField, event: Event) {
  const input = event.target as HTMLInputElement
  const value = input.valueAsNumber
  if (!Number.isFinite(value) || !Number.isInteger(value) || quickSaving.value) {
    input.value = String(getNumberParsed(field.name).value)
    return
  }
  const entityId = props.entityId
  const templateId = store.template?.id
  if (!templateId || store.entityId !== entityId) return
  quickSaving.value = true
  try {
    const latest = await $fetch<{ stats: { values: Record<string, unknown> }, template: { id: number, system_key: string | null } } | null>(`/api/entity-stats/${entityId}`)
    if (!latest || latest.template.id !== templateId) throw new Error('Template changed')
    const existing = latest.stats.values[field.name]
    const next = quickAttributeValue(value, field.has_modifier, latest.template.system_key, existing)
    await $fetch(`/api/entity-stats/${entityId}`, { method: 'POST', body: { template_id: templateId, values: { ...latest.stats.values, [field.name]: next } } })
    if (store.entityId === entityId) await store.loadStats(entityId)
    emit('changed')
  }
  catch {
    input.value = String(getNumberParsed(field.name).value)
    snackbarStore.error(t('entityStats.quickSaveError'))
  }
  finally { quickSaving.value = false }
}

function onNumberChange(field: StatTemplateField, value: number, modifier: number) {
  if (field.has_modifier) {
    store.setNumberWithModifier(field.name, value, modifier)
  }
  else {
    store.setFieldValue(field.name, value)
  }
}

function onModifierChange(field: StatTemplateField, value: number, modifier: number) {
  store.setNumberWithModifier(field.name, value, modifier)
}

// ============================================================================
// Click-to-edit attribute cells
// ============================================================================
const editingCell = ref<string | null>(null)

function computedDisplayModifier(field: StatTemplateField): number {
  const score = getNumberParsed(field.name).value
  const systemKey = store.template?.system_key ?? null
  if (field.has_modifier && (systemKey === 'dnd5e' || systemKey === 'pathfinder2e')) {
    return Math.floor((score - 10) / 2)
  }
  return getNumberParsed(field.name).modifier
}

function onAttributeScoreChange(field: StatTemplateField, event: Event) {
  editingCell.value = null
  const input = event.target as HTMLInputElement
  const value = Number(input.value)
  if (!Number.isFinite(value)) return
  if (field.has_modifier) {
    const systemKey = store.template?.system_key ?? null
    const modifier = (systemKey === 'dnd5e' || systemKey === 'pathfinder2e')
      ? Math.floor((value - 10) / 2)
      : getNumberParsed(field.name).modifier
    store.setNumberWithModifier(field.name, value, modifier)
  }
  else {
    store.setFieldValue(field.name, value)
  }
}

async function onToggleBoolean(fieldName: string, value: boolean) {
  await store.toggleBoolean(fieldName, value)
  emit('changed')
}

let resourceSaveTimer: ReturnType<typeof setTimeout> | null = null

function onResourceCurrentChange(fieldName: string, current: number) {
  store.setResourceValue(fieldName, current, getResource(fieldName).max)
  if (resourceSaveTimer) clearTimeout(resourceSaveTimer)
  resourceSaveTimer = setTimeout(async () => {
    await store.saveValues()
    emit('changed')
  }, 100)
}

// ============================================================================
// Template actions
// ============================================================================
async function assignTemplate() {
  if (!selectedTemplateId.value) return
  await store.assignTemplate(selectedTemplateId.value)
  snackbarStore.success(t('entityStats.saved'))
  emit('changed')
}

async function confirmChangeTemplate() {
  if (!changeTemplateId.value) return
  await store.changeTemplate(changeTemplateId.value)
  showChangeDialog.value = false
  changeTemplateId.value = null
  snackbarStore.success(t('entityStats.saved'))
  emit('changed')
}

async function removeStats() {
  await store.removeStats()
  showRemoveDialog.value = false
  snackbarStore.success(t('entityStats.removed'))
  emit('changed')
}

// ============================================================================
// Character Sheet PDF
// ============================================================================
function triggerPdfUpload() {
  pdfFileInput.value?.click()
}

async function handlePdfUpload(event: Event) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (!file) return

  uploadingPdf.value = true
  try {
    await store.uploadCharacterSheet(props.entityId, file)
    emit('changed')
  }
  catch (error) {
    console.error('PDF upload failed:', error)
    showUploadError('pdf')
  }
  finally {
    uploadingPdf.value = false
    if (target) target.value = ''
  }
}

function previewPdf(doc: DocumentInfo) {
  viewingPdf.value = doc
  showPdfPreview.value = true
}

function downloadPdf(doc: DocumentInfo) {
  if (!doc.file_path) return
  try {
    const link = document.createElement('a')
    link.href = `/documents/${doc.file_path}?download=1`
    link.download = `${doc.title}.pdf`
    link.style.display = 'none'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }
  catch (error) {
    console.error('Failed to download PDF:', error)
    showDownloadError()
  }
}

async function deleteSheet(doc: DocumentInfo) {
  try {
    await store.deleteCharacterSheet(props.entityId, doc.id)
    emit('changed')
  }
  catch (e) {
    console.error('Failed to delete character sheet:', e)
  }
}

// ============================================================================
// Built-in system presets
// ============================================================================
// Keys must match the server's stat-presets/index.ts system_key values
const BUILTIN_PRESETS = [
  { key: 'dnd5e', label: 'D&D 5e', icon: 'mdi-shield-sword' },
  { key: 'pathfinder2e', label: 'Pathfinder 2e', icon: 'mdi-sword-cross' },
  { key: 'savage-worlds', label: 'Savage Worlds', icon: 'mdi-fire' },
  { key: 'blank', label: 'Generic', icon: 'mdi-clipboard-list-outline' },
]

// Map campaign game system IDs → server preset lookup keys
// Player entities use the dnd5e-player variant when available
const SYSTEM_TO_PRESET_KEY: Record<string, string> = {
  dnd5e: 'dnd5e',
  pf2e: 'pathfinder2e',
  pathfinder2e: 'pathfinder2e',
  'savage-worlds': 'savage-worlds',
  savageworlds: 'savage-worlds',
  dsa5: 'dsa5',
  splittermond: 'splittermond',
}

function resolvePresetKey(systemId: string): string {
  if (systemId === 'dnd5e' && props.entityType === 'player') return 'dnd5e-player'
  if ((systemId === 'pf2e' || systemId === 'pathfinder2e') && props.entityType === 'player') return 'pathfinder2e-player'
  if ((systemId === 'savage-worlds' || systemId === 'savageworlds') && props.entityType === 'player') return 'savage-worlds-player'
  return SYSTEM_TO_PRESET_KEY[systemId] ?? systemId
}

const creatingPreset = ref<string | null>(null)

async function createFromPreset(systemKey: string) {
  if (creatingPreset.value) return
  const presetKey = resolvePresetKey(systemKey)
  // If a template for this preset already exists, assign it directly
  const existing = templatesStore.templates.find((t: { system_key: string | null }) => t.system_key === presetKey)
  if (existing) {
    selectedTemplateId.value = existing.id
    await assignTemplate()
    return
  }
  creatingPreset.value = systemKey
  try {
    const presetLabel = presetKey === 'dnd5e-player'
      ? 'D&D 5e (Player)'
      : presetKey === 'pathfinder2e-player'
        ? 'Pathfinder 2e (Player)'
        : presetKey === 'savage-worlds-player'
          ? 'Savage Worlds (Player)'
          : (BUILTIN_PRESETS.find(p => p.key === presetKey)?.label ?? presetKey)
    const template = await $fetch('/api/stat-templates', {
      method: 'POST',
      body: { name: presetLabel, system_key: presetKey, fromPreset: presetKey },
    }) as { id: number } | null
    if (template?.id) {
      await store.assignTemplate(template.id)
      await templatesStore.loadTemplates?.()
      snackbarStore.success(t('entityStats.saved'))
      emit('changed')
    }
  }
  catch (e) {
    console.error('Failed to create preset template:', e)
    snackbarStore.error(t('entityStats.quickSaveError'))
  }
  finally {
    creatingPreset.value = null
  }
}

function resolveAbbrevLabel(label: string): string {
  if (label.length <= 4) return label.toUpperCase()
  return label.substring(0, 3).toUpperCase()
}

function getModifierClass(mod: number): string {
  if (mod > 0) return 'stat-modifier-badge--positive'
  if (mod < 0) return 'stat-modifier-badge--negative'
  return 'stat-modifier-badge--neutral'
}

// ============================================================================
// PDF Import (Player D&D 5e character sheet)
// ============================================================================
function triggerPdfImport() {
  pdfImportInput.value?.click()
}

async function handlePdfImport(event: Event) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (!file) return
  importingPdf.value = true
  try {
    const formData = new FormData()
    formData.append('file', file)
    const result = await $fetch<{ fields: Record<string, unknown>; fieldCount: number }>(
      `/api/entity-stats/${props.entityId}/import-pdf`,
      { method: 'POST', body: formData },
    )
    importPreview.value = result.fields
    showImportDialog.value = true
  }
  catch {
    snackbarStore.error(t('entityStats.importError'))
  }
  finally {
    importingPdf.value = false
    if (target) target.value = ''
  }
}

async function applyImport() {
  if (!importPreview.value || !store.stats) return
  applyingImport.value = true
  try {
    // Merge imported values with existing — never overwrite current HP
    const merged = { ...store.localValues }
    for (const [key, value] of Object.entries(importPreview.value)) {
      if (key === 'hp') {
        const existing = merged.hp as { current?: number; max?: number } | undefined
        const incoming = value as { current?: number; max?: number }
        merged.hp = { current: existing?.current ?? 0, max: incoming.max ?? existing?.max ?? 0 }
      }
      else if (merged[key] === undefined || merged[key] === null || merged[key] === 0 || merged[key] === '') {
        merged[key] = value
      }
    }
    store.localValues = merged
    await store.saveValues()
    emit('changed')
    snackbarStore.success(t('entityStats.importApplied'))
    showImportDialog.value = false
  }
  catch {
    snackbarStore.error(t('entityStats.quickSaveError'))
  }
  finally { applyingImport.value = false }
}

// ============================================================================
// Lifecycle
// ============================================================================
// Always reload when mounted (template may have changed externally)
onMounted(async () => {
  await store.load(props.entityId)
  // Auto-apply the campaign's game system preset if entity has no stats yet
  const sys = campaignStore.gameSystem
  if (sys && sys.id !== 'generic' && !store.template) {
    await createFromPreset(sys.id)
  }
})

watch(() => props.entityId, (id) => {
  store.load(id)
})
</script>

<style scoped>
/* ── Original styles ── */
.quick-attribute-score {
  width: 100%; max-width: 5rem; padding: 3px 6px; border: 1px solid var(--dm-border-color);
  border-radius: 6px; background: var(--dm-bg-elevated); color: var(--dm-text-primary);
  text-align: center; font-size: 1.45rem; font-weight: 700;
}
.quick-attribute-score:focus-visible { outline: 2px solid var(--dm-accent); outline-offset: 2px; }
.stat-score-input {
  width: 100%; max-width: 5rem; padding: 3px 6px; border: 1px solid var(--dm-border-color);
  border-radius: 6px; background: var(--dm-bg-elevated); color: var(--dm-text-primary);
  text-align: center; font-size: 2rem; font-weight: 700;
}
.stat-score-input:focus-visible { outline: 2px solid var(--dm-accent); outline-offset: 2px; }
.stat-cell { border: 1px solid rgba(var(--v-border-color), 0.12); }
.field-row:hover { background-color: rgba(var(--v-theme-on-surface), 0.04); }
.centered-input :deep(input) { text-align: center; }
.pdf-viewer { width: 100%; min-height: 600px; }

/* ── D&D Beyond-inspired attribute band ── */
.stat-band {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  justify-content: center;
}

.stat-band-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 76px;
  max-width: 96px;
  flex: 1;
  background: var(--dm-bg-elevated, #22223a);
  border: 1.5px solid var(--dm-border-color, rgba(100,130,255,0.14));
  border-radius: 10px;
  padding: 12px 8px 14px;
  position: relative;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.stat-band-cell:hover {
  border-color: var(--dm-accent, #c9a84c);
  box-shadow: 0 0 0 1px var(--dm-accent, #c9a84c), 0 4px 16px rgba(0,0,0,0.25);
}

.stat-band-cell--wide {
  min-width: 200px;
  max-width: none;
  flex: 2;
}

.stat-name {
  font-family: var(--dm-font-brand, 'Cinzel', Georgia);
  font-size: 0.58rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: var(--dm-accent, #c9a84c);
  text-transform: uppercase;
  margin-bottom: 8px;
  text-align: center;
  line-height: 1.1;
}

.stat-score {
  font-size: 2.4rem;
  font-weight: 700;
  line-height: 1;
  color: var(--dm-text-primary, rgba(255,255,255,0.92));
  margin-bottom: 10px;
  text-align: center;
  letter-spacing: -0.02em;
}

.stat-score--editable {
  cursor: pointer;
  border-bottom: 2px solid transparent;
  border-radius: 2px;
  transition: border-color 0.15s, color 0.15s;
}
.stat-score--editable:hover {
  border-bottom-color: var(--dm-accent, #c9a84c);
  color: var(--dm-accent, #c9a84c);
}

.stat-score-text {
  font-size: 1.1rem;
  font-weight: 600;
  color: var(--dm-text-primary, rgba(255,255,255,0.92));
  margin-bottom: 6px;
  text-align: center;
}

/* Modifier badge — shield-ish hexagonal feel via clip-path */
.stat-modifier-badge {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 40px;
  min-height: 26px;
  text-align: center;
  font-size: 0.8rem;
  font-weight: 800;
  padding: 3px 10px;
  border-radius: 12px 12px 8px 8px;
  background: var(--dm-bg-surface, #1a1a2e);
  border: 1.5px solid var(--dm-border-color, rgba(100,130,255,0.14));
  color: var(--dm-text-muted, rgba(150,165,220,0.5));
  position: relative;
}

/* Top notch effect */
.stat-modifier-badge::before {
  content: '';
  position: absolute;
  top: -6px;
  left: 50%;
  transform: translateX(-50%);
  width: 0;
  height: 0;
  border-left: 6px solid transparent;
  border-right: 6px solid transparent;
  border-bottom: 6px solid var(--dm-bg-surface, #1a1a2e);
}

.stat-modifier-badge--positive {
  color: #4caf50;
  border-color: rgba(76,175,80,0.45);
  background: rgba(76,175,80,0.12);
}
.stat-modifier-badge--positive::before { border-bottom-color: rgba(76,175,80,0.12); }

.stat-modifier-badge--negative {
  color: #ef5350;
  border-color: rgba(239,83,80,0.45);
  background: rgba(239,83,80,0.12);
}
.stat-modifier-badge--negative::before { border-bottom-color: rgba(239,83,80,0.12); }

.stat-modifier-badge--neutral {
  color: var(--dm-text-muted, rgba(150,165,220,0.5));
}

.stat-edit-input {
  width: 100%;
  max-width: 64px;
}

.resource-block {
  padding: 2px 0;
}
</style>
