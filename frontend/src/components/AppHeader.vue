<script setup lang="ts">
import LanguageToggle from './LanguageToggle.vue';
</script>

<template>
  <header class="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 md:px-8">
    <span data-testid="app-header-name" class="text-sm font-semibold text-slate-900">Animal NutriTracker</span>
    <LanguageToggle />
  </header>
</template>
