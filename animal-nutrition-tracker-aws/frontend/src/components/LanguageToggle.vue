<script setup lang="ts">
import { currentLanguage, setLanguage, strings, type Language } from '../strings';

const languageOrder: Language[] = ['en', 'pl'];
const labels: Record<Language, string> = { en: 'EN', pl: 'PL' };
</script>

<template>
  <div class="flex rounded-md bg-slate-100 p-0.5" role="group" :aria-label="strings.a11y.language">
    <button
      v-for="lang in languageOrder"
      :key="lang"
      type="button"
      data-testid="language-toggle-button"
      :aria-pressed="currentLanguage === lang"
      class="rounded px-2 py-1 text-xs font-semibold transition-colors"
      :class="currentLanguage === lang ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'"
      @click="setLanguage(lang)"
    >
      {{ labels[lang] }}
    </button>
  </div>
</template>
