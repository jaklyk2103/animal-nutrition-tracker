<script setup lang="ts">
import { strings } from '../strings';
import { logout } from '../auth/keycloak';
import LanguageToggle from './LanguageToggle.vue';

</script>

<template>
  <header class="flex items-center justify-between border-b border-slate-200 bg-white px-4 pb-3 pt-[calc(env(safe-area-inset-top,0px)+0.75rem)] md:px-8">
    <span data-testid="app-header-name" class="text-sm font-semibold text-slate-900">Animal NutriTracker</span>
    <div class="flex items-center gap-3">
      <LanguageToggle />
      <button
        data-testid="logout-button"
        type="button"
        class="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50"
        @click="logout"
      >
        {{ strings.auth.logout }}
      </button>
    </div>
  </header>
</template>
