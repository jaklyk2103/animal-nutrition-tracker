<script setup lang="ts">
import { computed } from 'vue';
import type { Species } from '../api/client';

const props = withDefaults(defineProps<{ id: string; name: string; species: Species; size?: 'sm' | 'lg' }>(), {
  size: 'sm',
});

const PALETTE = [
  'bg-amber-100 text-amber-800',
  'bg-rose-100 text-rose-800',
  'bg-emerald-100 text-emerald-800',
  'bg-sky-100 text-sky-800',
  'bg-violet-100 text-violet-800',
  'bg-orange-100 text-orange-800',
];
const EMOJI: Record<Species, string> = { cat: '🐱', dog: '🐶', other: '🐾' };

const colour = computed(() => {
  let hash = 0;
  for (const char of props.id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return PALETTE[hash % PALETTE.length];
});
</script>

<template>
  <span
    data-testid="animal-avatar"
    class="flex shrink-0 items-center justify-center rounded-full"
    :class="[colour, size === 'lg' ? 'h-12 w-12 text-2xl' : 'h-7 w-7 text-base']"
    role="img"
    :aria-label="name"
  >
    {{ EMOJI[species] }}
  </span>
</template>
