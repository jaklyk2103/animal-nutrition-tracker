<script setup lang="ts">
import { useRouter } from 'vue-router';
import { strings } from '../strings';
import { logout } from '../auth/session';
import LanguageToggle from './LanguageToggle.vue';

const router = useRouter();

function onLogout(): void {
  logout();
  router.push({ name: 'login' });
}
</script>

<template>
  <header class="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 md:px-8">
    <span data-testid="app-header-name" class="text-sm font-semibold text-slate-900">Animal NutriTracker</span>
    <div class="flex items-center gap-3">
      <LanguageToggle />
      <button
        data-testid="logout-button"
        type="button"
        class="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50"
        @click="onLogout"
      >
        {{ strings.auth.logout }}
      </button>
    </div>
  </header>
</template>
