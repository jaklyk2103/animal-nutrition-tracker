<script setup lang="ts">
import type { IconLook } from '../../entryKinds';

withDefaults(defineProps<{ look: IconLook; size?: number }>(), { size: 22 });
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    :data-look="look"
  >
    <template v-if="look === 'food'">
      <path d="M3 11h18a9 9 0 0 1-18 0z" />
      <path d="M8 7c0-1.5 1-1.5 1-3M12 7c0-1.5 1-1.5 1-3M16 7c0-1.5 1-1.5 1-3" />
    </template>
    <path v-else-if="look === 'drink'" d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z" />
    <path v-else-if="look === 'ate'" d="M5 12.5l4.5 4.5L19 7.5" />
    <path v-else-if="look === 'snack'" d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z" />
    <template v-else-if="look === 'pee'">
      <path d="M10 5s5 5.5 5 9.5a5 5 0 0 1-10 0C5 10.5 10 5 10 5z" />
      <path d="M18.5 3.5s2.5 2.8 2.5 5a2.5 2.5 0 0 1-5 0c0-2.2 2.5-5 2.5-5z" />
    </template>
    <template v-else-if="look === 'vomit'">
      <path d="M4 5h9a3 3 0 0 1 3 3v2" />
      <path d="M4 5v6a4 4 0 0 0 4 4h2" />
      <path d="M13 14s3 3.5 3 6a3 3 0 0 1-6 0c0-2.5 3-6 3-6z" />
      <path d="M19 12v3M21 14l-2 1.5" />
    </template>
    <path v-else d="M7 19h10a3 3 0 0 0 0-6 3 3 0 0 0-2-5 3 3 0 0 0-3-4c0 2-2 3-2 5a3 3 0 0 0-3 3 3 3 0 0 0 0 7z" />
  </svg>
</template>
