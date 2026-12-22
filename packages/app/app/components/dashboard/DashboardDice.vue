<template>
  <div class="dashboard-dice">
    <div v-if="!roll" class="dashboard-dice__empty"><v-icon size="36">mdi-dice-multiple</v-icon></div>
    <div v-else class="dashboard-dice__result" aria-live="polite">
      <div class="dashboard-dice__total">{{ roll.total }}</div>
      <div class="dashboard-dice__formula">{{ roll.notation }}</div>
      <div class="dashboard-dice__faces"><span v-for="(value, index) in roll.results" :key="`${roll.ts}-${index}`" class="dashboard-dice__die">{{ value }}</span></div>
    </div>
  </div>
</template>
<script setup lang="ts">
import type { DiceRollSnapshot } from '~/composables/useDiceRollState'
defineProps<{ roll: DiceRollSnapshot | null }>()
</script>
<style scoped>
.dashboard-dice{position:relative;width:100%;height:100%;min-height:120px;overflow:hidden;background:radial-gradient(circle at center,rgba(197,154,44,.16),transparent 68%)}
.dashboard-dice__empty{height:100%;display:grid;place-items:center;opacity:.35;color:var(--dm-accent)}
.dashboard-dice__result{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px}
.dashboard-dice__total{font:700 clamp(2rem,5vw,4rem)/1 'Cinzel',Georgia,serif;color:var(--dm-accent);text-shadow:0 0 16px rgba(197,154,44,.35)}
.dashboard-dice__formula{font-size:.72rem;opacity:.8}.dashboard-dice__faces{display:flex;gap:5px;margin-top:5px;flex-wrap:wrap;justify-content:center}.dashboard-dice__die{min-width:28px;padding:4px 7px;border:1px solid rgba(197,154,44,.7);border-radius:6px;background:rgba(0,0,0,.42);font:700 .8rem/1 Georgia,serif;text-align:center;animation:dice-face-in .35s ease both}.dashboard-dice__die:nth-child(2){animation-delay:.06s}.dashboard-dice__die:nth-child(3){animation-delay:.12s}.dashboard-dice__die:nth-child(4){animation-delay:.18s}
@keyframes dice-face-in{from{opacity:0;transform:translateY(-10px) rotate(-8deg) scale(.8)}to{opacity:1;transform:translateY(0) rotate(0) scale(1)}}
</style>
