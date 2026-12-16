<script setup lang="ts">
// emblema a rombo: il numero del traguardo dentro, la rarità nel bordo (t1-t5); tratteggiato finché è bloccato
import { shortGoal } from '../../lib/profile/achievements'

defineProps<{ tier: number; goal: number; on?: boolean; hidden?: boolean; soft?: boolean }>()
</script>

<template>
  <span class="achv-badge" :class="[`t${tier}`, { on, soft }]" aria-hidden="true"><i>{{ hidden ? '?' : shortGoal(goal) }}</i></span>
</template>
