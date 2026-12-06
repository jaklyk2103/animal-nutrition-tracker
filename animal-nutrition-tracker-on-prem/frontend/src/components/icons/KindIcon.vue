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
      <!-- A flat yellow puddle of liquid that has run into two drips, with a few specks and chunks. -->
      <g stroke="none">
        <path
          fill="#dcb900"
          d="M2.8 13.2C2.6 11.4 4.4 10.6 6 10.9C7 9.6 9.4 9.3 10.8 10.2C12.4 9 15.2 9.2 16.4 10.6C18.4 10.2 21 11.2 21.2 13C21.6 14.6 19.8 15.6 18.2 15.4C17 16.5 14.8 16.4 13.8 15.6C12.4 16.6 10 16.5 9.2 15.5C7.4 16.4 5.2 16.1 4.6 15C3.4 15 2.9 14.2 2.8 13.2z"
        />
        <path fill="#dcb900" d="M7.6 15.2C7.6 17.4 8.2 18.6 8.2 19.8C8.2 21.4 5.8 21.4 5.8 19.8C5.8 18.6 6.4 17.4 6.4 15.2z" />
        <path fill="#dcb900" d="M18.6 15C18.6 16.6 19 17.4 19 18.2C19 19.5 17.2 19.5 17.2 18.2C17.2 17.4 17.6 16.6 17.6 15z" />
        <circle fill="#dcb900" cx="9.5" cy="6.8" r="0.9" />
        <circle fill="#dcb900" cx="14.6" cy="5.6" r="0.65" />
        <circle fill="#dcb900" cx="18.4" cy="7.4" r="0.5" />
        <circle fill="#dcb900" cx="12.6" cy="19.4" r="0.8" />
        <circle fill="#8f8a0a" cx="10" cy="13" r="0.9" />
        <circle fill="#8f8a0a" cx="15.2" cy="12.8" r="0.7" />
        <circle fill="#8f8a0a" cx="6.8" cy="12.9" r="0.55" />
      </g>
      <path d="M5.8 12c.9-.7 2-.9 3-.6" stroke="#fff3a1" stroke-width="1.2" />
    </template>
    <path v-else d="M7 19h10a3 3 0 0 0 0-6 3 3 0 0 0-2-5 3 3 0 0 0-3-4c0 2-2 3-2 5a3 3 0 0 0-3 3 3 3 0 0 0 0 7z" />
  </svg>
</template>
