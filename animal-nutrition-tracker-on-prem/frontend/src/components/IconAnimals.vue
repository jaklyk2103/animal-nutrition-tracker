<script setup lang="ts">
withDefaults(defineProps<{ class?: string }>(), { class: '' });
</script>

<template>
  <svg
    :class="$props.class"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    data-testid="icon-animals"
  >
    <circle cx="8" cy="8" r="2" />
    <circle cx="16" cy="8" r="2" />
    <circle cx="5" cy="14" r="2" />
    <circle cx="19" cy="14" r="2" />
    <path d="M12 12c-3 0-5 3-5 5.5 0 1.5 1.2 2.5 2.8 2.5 1 0 1.5-.5 2.2-.5s1.2.5 2.2.5c1.600 0 2.800-1 2.800-2.500C17 15 15 12 12 12z" />
  </svg>
</template>
