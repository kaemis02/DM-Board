<template>
  <div class="dm-stat-card" :style="minWidth ? `min-width: ${minWidth}` : ''">
    <span class="dm-stat-card__value" :style="color ? `color: ${color}` : ''">{{ value }}</span>
    <span class="dm-stat-card__label">{{ label }}</span>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  value: string | number
  label: string
  color?: string
  minWidth?: string
}>()
</script>
