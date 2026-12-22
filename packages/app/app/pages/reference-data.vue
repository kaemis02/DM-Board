<template>
  <v-container>
    <div class="d-flex align-center justify-space-between mb-2">
      <UiPageHeader :title="$t('referenceData.title')" :subtitle="$t('referenceData.subtitle')" class="flex-1" />
    </div>

    <v-tabs v-model="tab" show-arrows class="mb-6">
      <v-tab value="currencies">
        <v-icon start>mdi-cash-multiple</v-icon>
        {{ $t('campaigns.currencies.title') }}
      </v-tab>
      <v-tab value="stat-templates">
        <v-icon start>mdi-clipboard-list-outline</v-icon>
        {{ $t('statTemplates.title') }}
      </v-tab>
      <v-tab value="tags">
        <v-icon start>mdi-tag-multiple</v-icon>
        {{ $t('tags.manage.title') }}
      </v-tab>
      <!-- System tables are first-class tabs, not a system subsection. -->
      <v-tab v-for="table in systemReferenceTables" :key="`system-${table.name}`" :value="`system-${table.name}`">
        <v-icon start>mdi-book-open-page-variant</v-icon>
        {{ referenceTableLabel(table.name) }}
      </v-tab>
      <!-- Custom tabs -->
      <v-tab v-for="ct in customTabs" :key="ct.uuid" :value="`custom-${ct.uuid}`">
        <v-icon start size="small">mdi-table</v-icon>
        {{ ct.name }}
        <v-menu>
          <template #activator="{ props: menuProps }">
            <v-btn v-bind="menuProps" icon="mdi-dots-vertical" variant="text" size="x-small" density="compact" class="ml-1" @click.stop />
          </template>
          <v-list density="compact">
            <v-list-item :title="$t('referenceData.customTabs.renameTab')" prepend-icon="mdi-pencil-outline" @click="startRenameTab(ct)" />
            <v-list-item :title="$t('referenceData.customTabs.deleteTab')" prepend-icon="mdi-delete-outline" color="error" @click="confirmDeleteTab(ct)" />
          </v-list>
        </v-menu>
      </v-tab>
      <!-- Add custom tab button -->
      <v-tab v-if="activeCampaignId" value="__add__" @click.prevent="showAddTabDialog = true">
        <v-icon>mdi-plus</v-icon>
        {{ $t('referenceData.customTabs.addTab') }}
      </v-tab>
    </v-tabs>

    <v-tabs-window v-model="tab">
      <!-- Currencies Tab -->
      <v-tabs-window-item value="currencies">
        <div v-if="!activeCampaignId" class="text-center py-8">
          <v-icon icon="mdi-alert-circle-outline" size="48" color="warning" class="mb-4" />
          <p class="text-body-large">{{ $t('referenceData.noCampaignSelected') }}</p>
        </div>
        <div v-else>
          <div class="d-flex justify-end mb-4">
            <v-btn color="primary" prepend-icon="mdi-plus" @click="showCurrencyDialog = true">
              {{ $t('campaigns.currencies.add') }}
            </v-btn>
          </div>

          <v-data-table
            :headers="currencyHeaders"
            :items="sortedCurrencies"
            :loading="currenciesLoading"
            :sort-by="[]"
          >
            <template #[`item.sort`]="{ item, index }">
              <div class="d-flex">
                <v-btn
                  icon="mdi-chevron-up"
                  variant="text"
                  size="x-small"
                  :disabled="index === 0"
                  @click="moveCurrency(item, 'up')"
                />
                <v-btn
                  icon="mdi-chevron-down"
                  variant="text"
                  size="x-small"
                  :disabled="index === sortedCurrencies.length - 1"
                  @click="moveCurrency(item, 'down')"
                />
              </div>
            </template>
            <template #[`item.name`]="{ item }">
              {{ getCurrencyDisplayName(item.name) }}
              <v-chip v-if="item.is_default" size="x-small" color="primary" class="ml-2">
                {{ $t('campaigns.currencies.isDefault') }}
              </v-chip>
            </template>
            <template #[`item.actions`]="{ item }">
              <v-btn icon="mdi-pencil" variant="text" size="small" @click="editCurrency(item)" />
              <v-btn
                icon="mdi-delete"
                variant="text"
                size="small"
                color="error"
                @click="confirmDeleteCurrency(item)"
              />
            </template>
          </v-data-table>
        </div>
      </v-tabs-window-item>

      <!-- Stat Templates Tab -->
      <v-tabs-window-item value="stat-templates">
        <StatTemplatesEditor
          class="mt-2"
          @request-delete="confirmDeleteTemplate"
        />
      </v-tabs-window-item>

      <!-- Tags Tab -->
      <v-tabs-window-item value="tags">
        <ReferenceDataTagsManager class="mt-2" />
      </v-tabs-window-item>

      <!-- Built-in, local-only system reference data. Read-only by design. -->
      <v-tabs-window-item v-for="table in systemReferenceTables" :key="`system-window-${table.name}`" :value="`system-${table.name}`">
        <v-alert type="info" variant="tonal" density="compact" class="mb-4">
          {{ $t('referenceData.staticSystemHint') }}
        </v-alert>
        <v-data-table
          :headers="table.headers"
          :items="table.rows"
          density="comfortable"
          :items-per-page="25"
        />
      </v-tabs-window-item>

      <!-- Custom tabs -->
      <v-tabs-window-item v-for="ct in customTabs" :key="ct.uuid" :value="`custom-${ct.uuid}`">
        <ReferenceCustomTab :tab-id="ct.id" :columns="ct.columns" :campaign-id="activeCampaignId ? Number(activeCampaignId) : null" @update:columns="cols => onColumnsUpdated(ct, cols)" />
      </v-tabs-window-item>
    </v-tabs-window>

    <!-- Stat Template Delete Dialog -->
    <v-dialog v-model="showTemplateDeleteDialog" max-width="450">
      <v-card>
        <v-card-title>{{ $t('statTemplates.delete') }}</v-card-title>
        <v-card-text>
          <p>{{ $t('statTemplates.deleteConfirm', { name: deletingTemplate?.name }) }}</p>
          <v-alert
            v-if="deletingTemplateLinkedCount > 0"
            type="warning"
            variant="tonal"
            density="compact"
            class="mt-4"
          >
            {{ $t('statTemplates.deleteConfirmLinked', { count: deletingTemplateLinkedCount }) }}
          </v-alert>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="showTemplateDeleteDialog = false">
            {{ $t('common.cancel') }}
          </v-btn>
          <v-btn color="error" :loading="deletingTemplateLoading" @click="deleteTemplate">
            {{ $t('common.delete') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Currency Edit Dialog -->
    <v-dialog v-model="showCurrencyDialog" max-width="500" persistent>
      <v-card>
        <v-card-title>
          {{ editingCurrency ? $t('campaigns.currencies.edit') : $t('campaigns.currencies.add') }}
        </v-card-title>
        <v-card-text>
          <v-text-field
            v-model="currencyForm.code"
            :label="$t('campaigns.currencies.code')"
            :placeholder="$t('campaigns.currencies.codePlaceholder')"
            variant="outlined"
            class="mb-3"
            :rules="[(v) => !!v || $t('campaigns.nameRequired')]"
            maxlength="10"
          />
          <v-text-field
            v-model="currencyForm.name"
            :label="$t('campaigns.currencies.name')"
            :placeholder="$t('campaigns.currencies.namePlaceholder')"
            variant="outlined"
            class="mb-3"
            :rules="[(v) => !!v || $t('campaigns.nameRequired')]"
          />
          <v-text-field
            v-model="currencyForm.symbol"
            :label="$t('campaigns.currencies.symbol')"
            :placeholder="$t('campaigns.currencies.symbolPlaceholder')"
            variant="outlined"
            class="mb-3"
            maxlength="10"
          />
          <v-text-field
            v-model.number="currencyForm.exchange_rate"
            :label="$t('campaigns.currencies.exchangeRate')"
            :hint="$t('campaigns.currencies.exchangeRateHint')"
            persistent-hint
            variant="outlined"
            type="number"
            min="1"
            class="mb-3"
          />
          <v-switch
            v-model="currencyForm.is_default"
            :label="$t('campaigns.currencies.isDefault')"
            color="primary"
            hide-details
          />
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="closeCurrencyDialog">
            {{ $t('common.cancel') }}
          </v-btn>
          <v-btn
            color="primary"
            :disabled="!currencyForm.code || !currencyForm.name"
            :loading="savingCurrency"
            @click="saveCurrency"
          >
            {{ $t('common.save') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Currency Delete Dialog -->
    <v-dialog v-model="showCurrencyDeleteDialog" max-width="450">
      <v-card>
        <v-card-title>{{ $t('campaigns.currencies.deleteTitle') }}</v-card-title>
        <v-card-text>
          <p>{{ $t('campaigns.currencies.deleteConfirm', { name: deletingCurrency ? getCurrencyDisplayName(deletingCurrency.name) : '' }) }}</p>
          <v-alert
            v-if="deletingCurrencyItemCount > 0"
            type="warning"
            variant="tonal"
            density="compact"
            class="mt-4"
          >
            {{ $t('campaigns.currencies.deleteWarning', { count: deletingCurrencyItemCount }) }}
          </v-alert>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="showCurrencyDeleteDialog = false">
            {{ $t('common.cancel') }}
          </v-btn>
          <v-btn color="error" :loading="deletingCurrencyLoading" @click="deleteCurrency">
            {{ $t('common.delete') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Add custom tab dialog -->
    <v-dialog v-model="showAddTabDialog" max-width="380" persistent>
      <v-card>
        <v-card-title>{{ $t('referenceData.customTabs.addTab') }}</v-card-title>
        <v-card-text>
          <v-text-field
            v-model="newTabName"
            :label="$t('referenceData.customTabs.tabNameLabel')"
            :placeholder="$t('referenceData.customTabs.tabNamePlaceholder')"
            variant="outlined"
            autofocus
            hide-details
            @keydown.enter="createTab"
          />
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="showAddTabDialog = false">{{ $t('common.cancel') }}</v-btn>
          <v-btn color="primary" :disabled="!newTabName.trim()" :loading="savingTab" @click="createTab">{{ $t('common.save') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Rename custom tab dialog -->
    <v-dialog v-model="showRenameTabDialog" max-width="380" persistent>
      <v-card>
        <v-card-title>{{ $t('referenceData.customTabs.renameTab') }}</v-card-title>
        <v-card-text>
          <v-text-field
            v-model="renameTabValue"
            :label="$t('referenceData.customTabs.tabNameLabel')"
            variant="outlined"
            autofocus
            hide-details
            @keydown.enter="applyRenameTab"
          />
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="showRenameTabDialog = false">{{ $t('common.cancel') }}</v-btn>
          <v-btn color="primary" :disabled="!renameTabValue.trim()" :loading="savingTab" @click="applyRenameTab">{{ $t('common.save') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Delete custom tab dialog -->
    <v-dialog v-model="showDeleteTabDialog" max-width="400">
      <v-card>
        <v-card-title>{{ $t('referenceData.customTabs.deleteTab') }}</v-card-title>
        <v-card-text>{{ $t('referenceData.customTabs.deleteTabConfirm', { name: deletingTab?.name ?? '' }) }}</v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="showDeleteTabDialog = false">{{ $t('common.cancel') }}</v-btn>
          <v-btn color="error" :loading="savingTab" @click="applyDeleteTab">{{ $t('common.delete') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Success Snackbar -->
    <v-snackbar v-model="showSuccess" color="success" :timeout="3000">
      {{ successMessage }}
    </v-snackbar>

    <!-- Error Snackbar -->
    <v-snackbar v-model="showError" color="error" :timeout="5000">
      {{ errorMessage }}
    </v-snackbar>
  </v-container>
</template>

<script setup lang="ts">
import { useCampaignStore } from '~/stores/campaign'
import type { StatTemplate } from '~~/types/stat-template'
import { useStatTemplatesStore } from '~/stores/statTemplates'

interface Currency {
  id: number
  campaign_id: number
  code: string
  name: string
  symbol: string | null
  exchange_rate: number
  sort_order: number
  is_default: number
  created_at: string
}

const { t, locale } = useI18n()
const campaignStore = useCampaignStore()
const statTemplatesStore = useStatTemplatesStore()
const tab = ref('currencies')

const activeCampaignId = computed(() => campaignStore.activeCampaignId)

interface StaticReferenceTable {
  name: string
  headers: Array<{ title: string, key: string, sortable: boolean }>
  rows: Array<Record<string, string | number | boolean>>
}
interface RawReferenceTable {
  name: string
  columns: Array<{ key: string, label: string, type: string }>
  rows: Array<Record<string, string | number | boolean>>
}
const systemReferenceTables = ref<StaticReferenceTable[]>([])
const rawSystemReferenceTables = ref<RawReferenceTable[]>([])

const currencyHeaders = [
  { title: '', key: 'sort', sortable: false, width: '70px' },
  { title: t('campaigns.currencies.code'), key: 'code', sortable: false },
  { title: t('campaigns.currencies.name'), key: 'name', sortable: false },
  { title: t('campaigns.currencies.symbol'), key: 'symbol', sortable: false },
  { title: t('campaigns.currencies.exchangeRate'), key: 'exchange_rate', sortable: false },
  { title: t('common.actions'), key: 'actions', sortable: false, align: 'end' as const },
]

// Currency state
const currencies = ref<Currency[]>([])
const currenciesLoading = ref(false)
const sortedCurrencies = computed(() => [...currencies.value].sort((a, b) => a.sort_order - b.sort_order))
const showCurrencyDialog = ref(false)
const showCurrencyDeleteDialog = ref(false)
const editingCurrency = ref<Currency | null>(null)
const deletingCurrency = ref<Currency | null>(null)
const deletingCurrencyItemCount = ref(0)
const savingCurrency = ref(false)
const deletingCurrencyLoading = ref(false)
const currencyForm = ref({ code: '', name: '', symbol: '', exchange_rate: 1, is_default: false })

const referenceTableNames: Record<string, string> = {
  Attributes: 'Atributos', Skills: 'Habilidades', Edges: 'Ventajas', Hindrances: 'Desventajas',
  Conditions: 'Condiciones', Ranks: 'Rangos', 'Derived Combat': 'Combate derivado',
  Ancestries: 'Ascendencias', Classes: 'Clases', 'Proficiency Ranks': 'Rangos de competencia',
}
const referenceTableLabel = (name: string) => locale.value.toLowerCase().startsWith('es') ? (referenceTableNames[name] ?? name) : name
const referenceColumnNames: Record<string, string> = {
  Attribute: 'Atributo', 'Starting Die': 'Dado inicial', 'Common Use': 'Uso habitual',
  Skill: 'Habilidad', Description: 'Descripción', Edge: 'Ventaja', Hindrance: 'Desventaja',
  Condition: 'Condición', Rank: 'Rango', Advances: 'Avances', Summary: 'Resumen',
  Statistic: 'Estadística', Formula: 'Fórmula', Name: 'Nombre', Level: 'Nivel',
}
const referenceColumnLabel = (label: string) => referenceColumnNames[label] ?? label

const systemSpanish: Record<string, string> = {
  Attributes: 'Atributos', Skills: 'Habilidades', Edges: 'Ventajas', Hindrances: 'Desventajas', Conditions: 'Condiciones', Ranks: 'Rangos', 'Derived Combat': 'Combate derivado',
  Attribute: 'Atributo', 'Starting Die': 'Dado inicial', 'Common Use': 'Uso habitual', Skill: 'Habilidad', 'Linked Attribute': 'Atributo vinculado', Default: 'Base', Edge: 'Ventaja', Requirements: 'Requisitos', Effect: 'Efecto', Hindrance: 'Desventaja', Severity: 'Gravedad', State: 'Estado', 'Core Effect': 'Efecto principal', Rank: 'Rango', Advances: 'Avances', 'Campaign Milestone': 'Hito de campaña', Statistic: 'Estadística', 'Formula / Basis': 'Fórmula / base', Notes: 'Notas',
  Agility: 'Agilidad', Smarts: 'Astucia', Spirit: 'Espíritu', Strength: 'Fuerza', Vigor: 'Vigor', Athletics: 'Atletismo', 'Common Knowledge': 'Cultura general', Fighting: 'Lucha', Healing: 'Curación', Intimidation: 'Intimidación', Notice: 'Notar', Performance: 'Interpretación', Persuasion: 'Persuasión', Research: 'Investigación', Shooting: 'Disparo', Stealth: 'Sigilo', Survival: 'Supervivencia',
  'All Thumbs': 'Manazas', Anemic: 'Anémico', Arrogant: 'Arrogante', Bloodthirsty: 'Sed de sangre', 'Code of Honor': 'Código de honor', Enemy: 'Enemigo', Habit: 'Hábito', Loyal: 'Leal', Obligation: 'Obligación', Vengeful: 'Vengativo', Shaken: 'Atemorizado', Wounded: 'Herido', Incapacitated: 'Incapacitado', Stunned: 'Aturdido', Distracted: 'Distraído', Vulnerable: 'Vulnerable', Novice: 'Novato', Seasoned: 'Experimentado', Veteran: 'Veterano', Heroic: 'Heroico', Legendary: 'Legendario', Pace: 'Paso', Parry: 'Parada', Toughness: 'Dureza', 'Wild Die': 'Dado salvaje', Bennies: 'Bennies', 'Starting characters': 'Personajes iniciales', 'Experienced adventurers': 'Aventureros experimentados', 'Proven heroes': 'Héroes consagrados', 'Exceptional champions': 'Campeones excepcionales', 'The greatest living legends': 'Las mayores leyendas vivas',
}
const localizeSystemCell = (value: string | number | boolean) => {
  if (!locale.value.toLowerCase().startsWith('es') || typeof value !== 'string') return value
  let result = systemSpanish[value] ?? value
  const replacements: Array<[RegExp, string]> = [
    [/Untrained at d4-2/g, 'Sin entrenar a d4-2'], [/physical coordination/g, 'coordinación física'], [/language and reasoning/g, 'lenguaje y razonamiento'], [/Willpower, fear, recovery and social resilience/g, 'voluntad, miedo, recuperación y resistencia social'], [/Melee damage, carrying and physical power/g, 'daño cuerpo a cuerpo, carga y potencia física'], [/Toughness, stamina and resistance/g, 'dureza, resistencia y aguante'], [/Movement in inches on the tabletop\./g, 'Movimiento en pulgadas sobre la mesa.'], [/Target number for melee attacks\./g, 'Número objetivo para ataques cuerpo a cuerpo.'], [/Damage target number; wounds can apply beyond it\./g, 'Número objetivo de daño; las heridas pueden superar este valor.'], [/Wild Cards roll their trait die and a d6, keeping the best result\./g, 'Los comodines tiran su dado de rasgo y un d6, conservando el mejor resultado.'], [/Usually 3 per session/g, 'Normalmente 3 por sesión'], [/Spend to reroll, recover from Shaken or soak wounds\./g, 'Se gastan para repetir una tirada, recuperarse de Atemorizado o absorber heridas.'],
  ]
  for (const [pattern, replacement] of replacements) result = result.replace(pattern, replacement)
  return result
}

watch(activeCampaignId, async (newId) => {
  if (newId) await loadCurrencies()
  else currencies.value = []
}, { immediate: true })

function localizeReferenceTables(tables: RawReferenceTable[]): StaticReferenceTable[] {
  const isSpanish = locale.value.toLowerCase().startsWith('es')
  return tables.map(table => ({
    name: table.name,
    headers: table.columns.map(column => ({ title: isSpanish ? (systemSpanish[column.label] ?? referenceColumnLabel(column.label)) : column.label, key: column.key, sortable: true })),
    rows: table.rows.map(row => Object.fromEntries(Object.entries(row).map(([key, value]) => [key, isSpanish ? localizeSystemCell(value) : value]))),
  }))
}

watch(locale, () => {
  systemReferenceTables.value = localizeReferenceTables(rawSystemReferenceTables.value)
})

watch(activeCampaignId, async (id) => {
  if (!id) {
    rawSystemReferenceTables.value = []
    systemReferenceTables.value = []
    return
  }
  try {
    const result = await $fetch<{ tables: RawReferenceTable[] }>('/api/reference-data/system', { query: { campaignId: id } })
    rawSystemReferenceTables.value = result.tables
    systemReferenceTables.value = localizeReferenceTables(result.tables)
  }
  catch {
    rawSystemReferenceTables.value = []
    systemReferenceTables.value = []
  }
}, { immediate: true })

async function loadCurrencies() {
  if (!activeCampaignId.value) return
  currenciesLoading.value = true
  try {
    currencies.value = await $fetch<Currency[]>('/api/currencies', {
      query: { campaignId: activeCampaignId.value },
    })
  }
  catch { currencies.value = [] }
  finally { currenciesLoading.value = false }
}

function getCurrencyDisplayName(name: string): string {
  const defaults = ['copper', 'silver', 'gold', 'platinum']
  return defaults.includes(name.toLowerCase()) ? t(`campaigns.currencies.defaults.${name.toLowerCase()}`) : name
}

function editCurrency(currency: Currency) {
  editingCurrency.value = currency
  currencyForm.value = {
    code: currency.code,
    name: currency.name,
    symbol: currency.symbol || '',
    exchange_rate: currency.exchange_rate,
    is_default: Boolean(currency.is_default),
  }
  showCurrencyDialog.value = true
}

async function confirmDeleteCurrency(currency: Currency) {
  deletingCurrency.value = currency
  deletingCurrencyItemCount.value = 0
  try {
    const usage = await $fetch<{ itemCount: number }>(`/api/currencies/${currency.id}/usage`)
    deletingCurrencyItemCount.value = usage.itemCount
  }
  catch { /* ignore */ }
  showCurrencyDeleteDialog.value = true
}

function closeCurrencyDialog() {
  showCurrencyDialog.value = false
  editingCurrency.value = null
  currencyForm.value = { code: '', name: '', symbol: '', exchange_rate: 1, is_default: false }
}

async function saveCurrency() {
  if (!activeCampaignId.value) return
  savingCurrency.value = true
  try {
    if (editingCurrency.value) {
      await $fetch(`/api/currencies/${editingCurrency.value.id}`, {
        method: 'PATCH',
        body: { ...currencyForm.value, is_default: currencyForm.value.is_default ? 1 : 0 },
      })
    }
    else {
      await $fetch('/api/currencies', {
        method: 'POST',
        body: { campaignId: activeCampaignId.value, ...currencyForm.value, is_default: currencyForm.value.is_default ? 1 : 0 },
      })
    }
    await loadCurrencies()
    closeCurrencyDialog()
    successMessage.value = t('common.saved')
    showSuccess.value = true
  }
  catch (error) {
    const err = error as { data?: { message?: string } }
    errorMessage.value = err.data?.message || t('referenceData.saveError')
    showError.value = true
  }
  finally { savingCurrency.value = false }
}

async function deleteCurrency() {
  if (!deletingCurrency.value) return
  deletingCurrencyLoading.value = true
  try {
    await $fetch(`/api/currencies/${deletingCurrency.value.id}`, { method: 'DELETE' })
    await loadCurrencies()
    showCurrencyDeleteDialog.value = false
    deletingCurrency.value = null
  }
  catch (error) {
    const err = error as { data?: { message?: string } }
    errorMessage.value = err.data?.message || t('referenceData.deleteError')
    showError.value = true
  }
  finally { deletingCurrencyLoading.value = false }
}

async function moveCurrency(currency: Currency, direction: 'up' | 'down') {
  const sorted = sortedCurrencies.value
  const currentIndex = sorted.findIndex(c => c.id === currency.id)
  if (currentIndex === -1) return
  const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1
  if (targetIndex < 0 || targetIndex >= sorted.length) return
  const targetCurrency = sorted[targetIndex]
  if (!targetCurrency) return
  try {
    await Promise.all([
      $fetch(`/api/currencies/${currency.id}`, { method: 'PATCH', body: { sort_order: targetCurrency.sort_order } }),
      $fetch(`/api/currencies/${targetCurrency.id}`, { method: 'PATCH', body: { sort_order: currency.sort_order } }),
    ])
    await loadCurrencies()
  }
  catch {
    errorMessage.value = t('referenceData.saveError')
    showError.value = true
  }
}

// Stat Templates
const showTemplateDeleteDialog = ref(false)
const deletingTemplate = ref<StatTemplate | null>(null)
const deletingTemplateLinkedCount = ref(0)
const deletingTemplateLoading = ref(false)

async function confirmDeleteTemplate(template: StatTemplate) {
  deletingTemplate.value = template
  deletingTemplateLinkedCount.value = 0
  try {
    const result = await statTemplatesStore.checkDelete(template.id)
    if (result.requiresConfirmation) {
      deletingTemplateLinkedCount.value = result.linkedEntityCount || 0
    }
  }
  catch { /* ignore */ }
  showTemplateDeleteDialog.value = true
}

async function deleteTemplate() {
  if (!deletingTemplate.value) return
  deletingTemplateLoading.value = true
  try {
    await statTemplatesStore.deleteTemplate(deletingTemplate.value.id)
    showTemplateDeleteDialog.value = false
    deletingTemplate.value = null
    successMessage.value = t('statTemplates.deleted')
    showSuccess.value = true
  }
  catch (error) {
    const err = error as { data?: { message?: string } }
    errorMessage.value = err.data?.message || t('referenceData.deleteError')
    showError.value = true
  }
  finally { deletingTemplateLoading.value = false }
}

watch(tab, (newTab) => {
  if (newTab === 'stat-templates') statTemplatesStore.ensureLoaded()
  if (newTab === '__add__') {
    tab.value = 'currencies' // reset before dialog opens
    showAddTabDialog.value = true
  }
})

// Shared feedback state
const showSuccess = ref(false)
const successMessage = ref('')
const showError = ref(false)
const errorMessage = ref('')

// ── Custom tabs ─────────────────────────────────────────────────────────
type ColumnType = 'text' | 'number' | 'entity_link'
type EntityKind = 'NPC' | 'Location' | 'Item' | 'Faction' | 'Lore'
interface ColumnDef { name: string, label?: string, type: ColumnType, entityKind?: EntityKind }
interface CustomTab { id: number, uuid: string, name: string, columns: ColumnDef[] }
function normalizeColumns(raw: unknown): ColumnDef[] {
  let parsed = raw
  if (typeof parsed === 'string') { try { parsed = JSON.parse(parsed) } catch { parsed = [] } }
  if (!Array.isArray(parsed)) return []
  return parsed.map((c: unknown) => {
    if (typeof c === 'string') return { name: c, type: 'text' as const }
    const obj = c as Record<string, unknown>
    // D&D 5e auto-populated format: { key, label, type } — use key as data lookup name, label for display
    if (!obj.name && obj.key) return { name: String(obj.key), label: obj.label ? String(obj.label) : undefined, type: (obj.type as ColumnType) ?? 'text' }
    return c as ColumnDef
  })
}

const customTabs = ref<CustomTab[]>([])
const showAddTabDialog = ref(false)
const showRenameTabDialog = ref(false)
const showDeleteTabDialog = ref(false)
const newTabName = ref('')
const renameTabValue = ref('')
const renamingTab = ref<CustomTab | null>(null)
const deletingTab = ref<CustomTab | null>(null)
const savingTab = ref(false)

watch(activeCampaignId, async (id) => {
  if (id) await loadCustomTabs()
  else customTabs.value = []
}, { immediate: true })

async function loadCustomTabs() {
  if (!activeCampaignId.value) return
  try {
    const raw = await $fetch<Array<{ id: number, uuid: string, name: string, columns: unknown }>>('/api/reference-tabs', { query: { campaignId: activeCampaignId.value } })
    customTabs.value = raw.map(t => ({ ...t, columns: normalizeColumns(t.columns) }))
  }
  catch { customTabs.value = [] }
}

async function createTab() {
  if (!newTabName.value.trim() || !activeCampaignId.value) return
  savingTab.value = true
  try {
    const created = await $fetch<Record<string, unknown>>('/api/reference-tabs', {
      method: 'POST',
      body: { campaignId: Number(activeCampaignId.value), name: newTabName.value.trim(), columns: [] },
    })
    customTabs.value.push({ ...created, columns: normalizeColumns(created.columns) } as unknown as CustomTab)
    tab.value = `custom-${created.uuid}`
    showAddTabDialog.value = false
    newTabName.value = ''
  }
  catch {
    errorMessage.value = t('referenceData.saveError')
    showError.value = true
  }
  finally { savingTab.value = false }
}

function startRenameTab(ct: CustomTab) {
  renamingTab.value = ct
  renameTabValue.value = ct.name
  showRenameTabDialog.value = true
}

async function applyRenameTab() {
  if (!renamingTab.value || !renameTabValue.value.trim()) return
  savingTab.value = true
  try {
    await $fetch(`/api/reference-tabs/${renamingTab.value.id}`, { method: 'PUT', body: { name: renameTabValue.value.trim() } })
    renamingTab.value.name = renameTabValue.value.trim()
    showRenameTabDialog.value = false
  }
  catch {
    errorMessage.value = t('referenceData.saveError')
    showError.value = true
  }
  finally { savingTab.value = false }
}

function confirmDeleteTab(ct: CustomTab) {
  deletingTab.value = ct
  showDeleteTabDialog.value = true
}

async function applyDeleteTab() {
  if (!deletingTab.value) return
  savingTab.value = true
  try {
    await $fetch(`/api/reference-tabs/${deletingTab.value.id}`, { method: 'DELETE' })
    customTabs.value = customTabs.value.filter(ct => ct.id !== deletingTab.value!.id)
    if (tab.value === `custom-${deletingTab.value.uuid}`) tab.value = 'currencies'
    showDeleteTabDialog.value = false
  }
  catch {
    errorMessage.value = t('referenceData.deleteError')
    showError.value = true
  }
  finally { savingTab.value = false }
}

function onColumnsUpdated(ct: CustomTab, cols: ColumnDef[]) {
  ct.columns = cols
}
</script>
