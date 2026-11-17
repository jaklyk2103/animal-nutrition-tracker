<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { strings } from '../strings';
import { logout } from '../auth/keycloak';
import { selectedAnimal } from '../animals/store';
import type { Animal } from '../api/client';
import LanguageToggle from './LanguageToggle.vue';
import AnimalAvatar from './AnimalAvatar.vue';
import AnimalSwitchSheet from './AnimalSwitchSheet.vue';
import ChevronDownIcon from './icons/ChevronDownIcon.vue';

// The animal pill only makes sense on screens that show one animal's data.
defineProps<{ showAnimal?: boolean }>();

const router = useRouter();
const switching = ref(false);

function pick(animal: Animal): void {
  switching.value = false;
  const name = router.currentRoute.value.name === 'history' ? 'history' : 'today';
  void router.push({ name, params: { animalId: animal.id } });
}

function manage(): void {
  switching.value = false;
  void router.push({ name: 'animals' });
}
</script>

<template>
  <header class="flex items-center justify-between border-b border-slate-200 bg-white px-4 pb-3 pt-[calc(env(safe-area-inset-top,0px)+0.75rem)] md:px-8">
    <button
      v-if="showAnimal && selectedAnimal"
      type="button"
      data-testid="animal-pill"
      class="flex min-h-9 items-center gap-2 rounded-full border border-slate-200 bg-slate-50 py-1 pl-1 pr-3 text-sm font-semibold text-slate-900"
      @click="switching = true"
    >
      <AnimalAvatar :id="selectedAnimal.id" :name="selectedAnimal.name" :species="selectedAnimal.species" />
      <span data-testid="animal-pill-name" class="max-w-[9rem] truncate">{{ selectedAnimal.name }}</span>
      <ChevronDownIcon />
    </button>
    <span v-else data-testid="app-header-name" class="text-sm font-semibold text-slate-900">Animal NutriTracker</span>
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
    <AnimalSwitchSheet v-if="switching" @close="switching = false" @pick="pick" @manage="manage" />
  </header>
</template>
