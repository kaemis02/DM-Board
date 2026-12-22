<template>
  <v-dialog
    v-model="open"
    max-width="600"
    class="dice-dialog"
  >
      <v-card class="dice-card" rounded="lg">
        <!-- Header -->
        <div class="dice-card__header">
          <span class="dice-card__title">🎲 {{ $t('dice.title') }}</span>
          <v-btn icon="mdi-close" size="small" variant="text" @click="open = false" />
        </div>

        <!-- TRAY: DiceBox WebGL canvas renders here -->
        <div id="dice-tray-canvas" class="dice-tray" aria-hidden="true">
          <!-- Placeholder shown while WebGL loads -->
          <div v-if="!diceBoxReady && !rolling" class="dice-tray__placeholder">
            <v-icon size="52" class="dice-tray__icon">mdi-dice-multiple</v-icon>
            <span class="dice-tray__hint">{{ $t('dice.loading') }}</span>
          </div>

          <!-- Result overlay (fades in after rolling stops) -->
          <Transition name="result-pop">
            <div v-if="lastResult && !rolling" class="dice-tray__result">
              <div class="dice-result__total">{{ lastResult.total }}</div>
              <div v-if="lastResult.rolls && lastResult.rolls.length > 1" class="dice-result__dice-row">
                <span v-for="(val, idx) in lastResult.rolls" :key="idx" class="dice-result__die-chip">{{ val }}</span>
                <span v-if="lastResult.modifier !== 0" class="dice-result__die-chip dice-result__die-chip--mod">{{ lastResult.modifier > 0 ? `+${lastResult.modifier}` : lastResult.modifier }}</span>
              </div>
              <div class="dice-result__formula">{{ lastResult.formula }}</div>
            </div>
          </Transition>
        </div>

        <!-- Controls -->
        <div class="dice-controls">
          <!-- Die type chips (click = +1, right-click = -1) -->
          <div class="dice-type-row">
            <button
              v-for="die in DICE_TYPES"
              :key="die"
              class="dice-type-btn"
              :class="{ 'dice-type-btn--active': selected[die] > 0 }"
              @click="increment(die)"
              @contextmenu.prevent="decrement(die)"
            >
              {{ die }}
              <span v-if="selected[die] > 0" class="dice-count-badge">{{ selected[die] }}</span>
            </button>
          </div>

          <!-- Modifier + Roll button -->
          <div class="dice-count-row">
            <span class="dice-count-label">{{ $t('dice.modifier') }}:</span>
            <v-btn
              icon="mdi-minus"
              size="small"
              variant="tonal"
              @click="modifier--"
            />
            <span class="dice-count-display">{{ modifier >= 0 ? `+${modifier}` : modifier }}</span>
            <v-btn
              icon="mdi-plus"
              size="small"
              variant="tonal"
              @click="modifier++"
            />
            <v-btn
              color="primary"
              variant="tonal"
              :loading="rolling"
              class="roll-btn ml-auto"
              :disabled="!hasSelection"
              prepend-icon="mdi-dice-multiple"
              @click="roll"
            >
              {{ $t('dice.roll') }}
            </v-btn>
            <v-btn v-if="hasSelection || modifier !== 0" icon size="x-small" variant="text" :title="$t('common.clear')" @click="clearSelection">
              <v-icon size="16">mdi-close</v-icon>
            </v-btn>
          </div>
        </div>

        <!-- History -->
        <div v-if="history.length" class="dice-history">
          <div class="dice-history__label">{{ $t('dice.history') }}</div>
          <div
            v-for="entry in history"
            :key="entry.id"
            class="dice-history__entry"
            @click="applyHistoryEntry(entry)"
          >
            <div class="entry-row1">
              <span class="entry-formula">{{ entry.formula }}</span>
              <span class="entry-equals">= </span>
              <span class="entry-total">{{ entry.total }}</span>
            </div>
            <div v-if="entry.breakdown" class="entry-row2">
              <span
                v-for="(val, idx) in entry.breakdown.split(' + ')"
                :key="idx"
                class="entry-die-val"
              >{{ val }}</span>
            </div>
          </div>
        </div>
      </v-card>
    </v-dialog>
</template>

<script setup lang="ts">
import { useTheme } from 'vuetify'
import { useDiceRollState } from '~/composables/useDiceRollState'
const DICE_TYPES = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100'] as const
type DieType = typeof DICE_TYPES[number]

const open = useState('dice-drawer-open', () => false)
const vuetifyTheme = useTheme()
const selected = reactive<Record<DieType, number>>({ d4: 0, d6: 0, d8: 0, d10: 0, d12: 0, d20: 0, d100: 0 })
const modifier = ref(0)
const rolling = ref(false)
const diceBoxReady = ref(false)
const lastResult = ref<{ total: number, formula: string, breakdown: string | null, rolls: number[] | null, modifier: number } | null>(null)
const history = ref<Array<{ id: number, formula: string, total: number, breakdown: string | null }>>([])
const { publishRoll } = useDiceRollState()
let diceBoxInstance: any = null
let historyId = 0

const hasSelection = computed(() => DICE_TYPES.some(d => selected[d] > 0))

function increment(die: DieType) { if (selected[die] < 20) selected[die]++ }
function decrement(die: DieType) { if (selected[die] > 0) selected[die]-- }
function clearSelection() {
  for (const d of DICE_TYPES) selected[d] = 0
  modifier.value = 0
  lastResult.value = null
}

// Initialise DiceBox against the in-dialog tray on first open.
// We bypass useDiceBox (singleton bound to #global-dice-box) and use
// @3d-dice/dice-box directly so we control the target container.
async function initDiceBox() {
  if (!import.meta.client || diceBoxInstance) return
  try {
    await nextTick() // ensure #dice-tray-canvas is in DOM
    const DiceBox = (await import('@3d-dice/dice-box')).default
    diceBoxInstance = new DiceBox({
      container: '#dice-tray-canvas',
      assetPath: '/dice-box/',
      theme: 'default',
      themeColor: vuetifyTheme.global.current.value.dark ? '#c9a84c' : '#5b7f95',
      scale: 9,
      gravity: 8,
      throwForce: 3,
      spinForce: 1,
      startingHeight: 14,
      settleTimeout: 3000,
      enableShadows: true,
      lightIntensity: 1,
    })
    await diceBoxInstance.init()
    diceBoxReady.value = true
  }
  catch (err) {
    console.warn('DiceBox WebGL init failed — using 2-D fallback:', err)
    diceBoxReady.value = true
  }
}

watch(open, async (visible) => {
  if (visible) {
    // If the WebGL canvas was destroyed (e.g. theme change re-rendered the dialog), force reinit
    if (diceBoxInstance && import.meta.client) {
      const tray = document.getElementById('dice-tray-canvas')
      if (!tray || !tray.querySelector('canvas')) diceBoxInstance = null
    }
    await initDiceBox()
  }
  else {
    // Clear dice but keep instance so re-opening is instant
    try { diceBoxInstance?.clear() } catch { /* ignore */ }
    lastResult.value = null
  }
})

// ── Rolling ─────────────────────────────────────────────────────────────────

async function roll() {
  if (rolling.value || !hasSelection.value) return
  rolling.value = true
  lastResult.value = null

  // Build formula from all selected dice
  const formulaParts: string[] = []
  for (const die of DICE_TYPES) {
    if (selected[die] > 0) formulaParts.push(`${selected[die]}${die}`)
  }
  if (modifier.value !== 0) formulaParts.push(modifier.value >= 0 ? `+${modifier.value}` : `${modifier.value}`)
  const formula = formulaParts.join(' ')

  // Compute the fallback result first (used for multi-type or DiceBox failure)
  const allRolls: number[] = []
  let total = 0
  for (const die of DICE_TYPES) {
    const count = selected[die]
    if (!count) continue
    const sides = parseInt(die.replace('d', ''), 10)
    for (let i = 0; i < count; i++) {
      const r = Math.floor(Math.random() * sides) + 1
      allRolls.push(r)
      total += r
    }
  }
  total += modifier.value

  // Try DiceBox for 3D visuals
  const selectedTypes = DICE_TYPES.filter(d => selected[d] > 0)
  try {
    if (diceBoxInstance && diceBoxReady.value && selectedTypes.length > 0) {
      const diceFormula = selectedTypes.map(die => `${selected[die]}${die}`).join('+')
      const diceResult = await diceBoxInstance.roll(diceFormula) as any
      // DiceBox 1.1 returns an array of roll groups. Keep the 3D result as
      // the single source of truth; never mix it with the fallback RNG.
      const groups = Array.isArray(diceResult)
        ? diceResult
        : (Array.isArray(diceResult?.dice) ? diceResult.dice : [])
      const dbRolls = groups.flatMap((group: any) => {
        if (Array.isArray(group.rolls)) return group.rolls.map((r: any) => r.value).filter((v: unknown): v is number => typeof v === 'number')
        return typeof group.value === 'number' ? [group.value] : []
      })
      const dbTotal = typeof diceResult?.total === 'number'
        ? diceResult.total
        : groups.reduce((sum: number, group: any) => sum + (typeof group.value === 'number' ? group.value : 0), 0)
      if (dbRolls.length === allRolls.length) {
        allRolls.splice(0, allRolls.length, ...dbRolls)
        total = dbTotal + modifier.value
      }
    }
  }
  catch { /* ignore DiceBox errors — fallback result already computed */ }

  const breakdown = allRolls.length > 1 ? allRolls.join(' + ') : null
  lastResult.value = { total, formula, breakdown, rolls: allRolls.length > 0 ? [...allRolls] : null, modifier: modifier.value }
  publishRoll({ notation: formula, results: [...allRolls], total, ts: Date.now() })
  addHistory(formula, total, breakdown)
  rolling.value = false
}

function addHistory(formula: string, total: number, breakdown: string | null) {
  history.value.unshift({ id: ++historyId, formula, total, breakdown })
  history.value = history.value.slice(0, 10)
}

function applyHistoryEntry(entry: { formula: string }) {
  // Clear current selection
  for (const d of DICE_TYPES) selected[d] = 0
  modifier.value = 0
  // Parse multi-die formula like "2d6 1d20 +3"
  const parts = entry.formula.split(' ')
  for (const part of parts) {
    const dieMatch = part.match(/^(\d+)(d\d+)$/i)
    if (dieMatch) {
      const count = parseInt(dieMatch[1] ?? '1', 10)
      const die = dieMatch[2]?.toLowerCase() as DieType
      if ((DICE_TYPES as readonly string[]).includes(die)) selected[die] = Math.min(count, 20)
    }
    else {
      const modMatch = part.match(/^([+-]\d+)$/)
      if (modMatch) modifier.value = parseInt(modMatch[1]!, 10)
    }
  }
}
</script>

<style scoped>
/* ── Dialog card ──────────────────────────────────────────── */
.dice-card {
  background: var(--dm-bg-surface, #1a1a2e);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  max-height: 85vh;
}

.dice-card__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 8px 10px 16px;
  flex-shrink: 0;
  border-bottom: 1px solid rgba(var(--v-border-color), 0.15);
}

.dice-card__title {
  font-family: 'Cinzel', Georgia, serif;
  font-size: 1rem;
  font-weight: 600;
  color: var(--dm-accent, #c9a84c);
  letter-spacing: 0.03em;
}

/* ── Tray ─────────────────────────────────────────────────── */
.dice-tray {
  position: relative;
  flex-shrink: 0;
  height: 240px;
  background:
    radial-gradient(ellipse 60% 45% at 50% 110%, rgba(201,168,76,0.22) 0%, transparent 65%),
    radial-gradient(ellipse 100% 100% at 50% 50%, #060810 0%, #010108 100%);
  overflow: hidden;
  border-bottom: 1px solid rgba(201,168,76,0.14);
  box-shadow: inset 0 -1px 0 rgba(201,168,76,0.07);
}

/* Make DiceBox canvas fill the tray */
.dice-tray :deep(canvas) {
  position: absolute !important;
  inset: 0 !important;
  width: 100% !important;
  height: 100% !important;
  background: transparent !important;
}

.dice-tray__placeholder {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  pointer-events: none;
}
.dice-tray__icon { opacity: 0.18; color: var(--dm-accent, #c9a84c); filter: drop-shadow(0 0 12px rgba(201,168,76,0.3)); }
.dice-tray__hint { font-size: 0.72rem; opacity: 0.25; letter-spacing: 0.06em; text-transform: uppercase; font-family: 'Cinzel', Georgia, serif; }

/* Result overlay at bottom of tray */
.dice-tray__result {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  background: radial-gradient(ellipse 55% 50% at 50% 60%, rgba(0,0,0,0.5) 0%, transparent 80%);
}
.dice-result__total {
  font-family: 'Cinzel', Georgia, serif;
  font-size: 4.5rem;
  font-weight: 700;
  line-height: 1;
  color: var(--dm-accent, #c9a84c);
  text-shadow:
    0 0 40px rgba(201,168,76,0.7),
    0 2px 8px rgba(0,0,0,0.9);
  letter-spacing: -0.02em;
}
.dice-result__dice-row {
  display: flex;
  gap: 5px;
  flex-wrap: wrap;
  justify-content: center;
  margin-top: 8px;
}
.dice-result__die-chip {
  font-family: 'Cinzel', Georgia, serif;
  font-size: 0.95rem;
  font-weight: 700;
  background: rgba(0,0,0,0.45);
  border: 1px solid rgba(201,168,76,0.5);
  border-radius: 6px;
  padding: 2px 9px;
  color: rgba(255,255,255,0.9);
  min-width: 28px;
  text-align: center;
}
.dice-result__die-chip--mod {
  border-color: rgba(255,255,255,0.3);
  color: rgba(255,255,255,0.65);
}
.dice-result__formula {
  font-size: 0.72rem;
  color: rgba(255,255,255,0.4);
  margin-top: 5px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

/* ── Controls ─────────────────────────────────────────────── */
.dice-controls {
  flex-shrink: 0;
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  border-bottom: 1px solid rgba(var(--v-border-color), 0.1);
}

.dice-type-row {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.dice-type-btn {
  font-family: 'Cinzel', Georgia, serif;
  font-size: 0.8rem;
  font-weight: 600;
  padding: 5px 11px;
  border-radius: 20px;
  border: 1px solid rgba(var(--v-border-color), 0.3);
  background: rgba(var(--v-theme-on-surface), 0.05);
  color: rgba(var(--v-theme-on-surface), 0.75);
  cursor: pointer;
  transition: all 0.15s;
  position: relative;
}
.dice-type-btn:hover {
  background: rgba(var(--v-theme-primary), 0.12);
  border-color: rgba(var(--v-theme-primary), 0.6);
}
.dice-type-btn--active {
  background: rgba(var(--v-theme-primary), 0.2);
  border-color: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-primary));
  box-shadow: 0 0 8px rgba(var(--v-theme-primary), 0.3);
}

.dice-count-badge {
  position: absolute;
  top: -5px;
  right: -5px;
  background: rgb(var(--v-theme-primary));
  color: #fff;
  font-size: 0.6rem;
  font-weight: 700;
  min-width: 15px;
  height: 15px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 3px;
  line-height: 1;
  font-family: system-ui, sans-serif;
}
.dice-count-label {
  font-size: 0.75rem;
  color: rgba(var(--v-theme-on-surface), 0.5);
  white-space: nowrap;
}
.dice-count-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.dice-count-display {
  font-family: 'Cinzel', Georgia, serif;
  font-size: 1.1rem;
  font-weight: 600;
  min-width: 44px;
  text-align: center;
  color: var(--dm-accent, #c9a84c);
}
.roll-btn { font-family: 'Cinzel', Georgia, serif; }

/* ── History ──────────────────────────────────────────────── */
.dice-history {
  flex: 1;
  overflow-y: auto;
  padding: 8px 16px 12px;
  min-height: 0;
}
.dice-history__label {
  font-size: 0.65rem;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: rgba(var(--v-theme-on-surface), 0.4);
  font-family: 'Cinzel', Georgia, serif;
  margin-bottom: 6px;
}
.dice-history__entry {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 6px 4px;
  border-bottom: 1px solid rgba(var(--v-border-color), 0.08);
  cursor: pointer;
  border-radius: 4px;
  transition: background 0.1s;
}
.dice-history__entry:hover { background: rgba(var(--v-theme-on-surface), 0.05); }
.entry-row1 { display: flex; align-items: baseline; gap: 4px; }
.entry-row2 { display: flex; gap: 4px; flex-wrap: wrap; padding-left: 2px; }
.entry-formula   { font-family: 'Cinzel', Georgia, serif; font-size: 0.75rem; opacity: 0.6; min-width: 36px; }
.entry-equals    { font-size: 0.75rem; opacity: 0.5; }
.entry-total     { font-weight: 700; color: var(--dm-accent, #c9a84c); font-size: 1rem; }
.entry-die-val {
  font-size: 0.72rem;
  font-weight: 600;
  background: rgba(var(--v-theme-on-surface), 0.08);
  border: 1px solid rgba(var(--v-border-color), 0.2);
  border-radius: 4px;
  padding: 1px 6px;
  color: rgba(var(--v-theme-on-surface), 0.85);
  font-variant-numeric: tabular-nums;
}

/* Fantasy Light: the dice tray follows the cool daylight palette instead of
   the dark/gold arena used by Fantasy Dark. */
:global(.v-theme--fantasy-light .dice-card) {
  background: rgba(246,249,252,0.98) !important;
}
:global(.v-theme--fantasy-light .dice-tray) {
  background:
    radial-gradient(ellipse 60% 45% at 50% 110%, rgba(91,127,149,0.24) 0%, transparent 65%),
    radial-gradient(ellipse 100% 100% at 50% 50%, #dce8f0 0%, #b8cbd8 100%);
  border-bottom-color: rgba(91,127,149,0.24);
  box-shadow: inset 0 -1px 0 rgba(91,127,149,0.12);
}
:global(.v-theme--fantasy-light .dice-tray__result) {
  background: radial-gradient(ellipse 55% 50% at 50% 60%, rgba(91,127,149,0.22) 0%, transparent 80%);
}
:global(.v-theme--fantasy-light .dice-result__total) {
  color: #5b7f95;
  text-shadow: 0 0 32px rgba(91,127,149,0.34), 0 2px 8px rgba(38,54,66,0.28);
}
:global(.v-theme--fantasy-light .dice-result__die-chip) {
  background: rgba(91,127,149,0.25);
  border-color: rgba(91,127,149,0.5);
  color: rgba(38,54,66,0.9);
}
:global(.v-theme--fantasy-light .dice-result__formula) {
  color: rgba(38,54,66,0.45);
}

/* ── Result pop animation ─────────────────────────────────── */
.result-pop-enter-active { animation: pop 0.35s cubic-bezier(0.34, 1.56, 0.64, 1); }
@keyframes pop {
  from { opacity: 0; transform: scale(0.7) translateY(10px); }
  to   { opacity: 1; transform: scale(1) translateY(0); }
}
</style>
