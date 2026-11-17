<script setup lang="ts">
import { computed, type Component } from 'vue';
import { strings } from '../strings';
import IconToday from './IconToday.vue';
import IconHistory from './IconHistory.vue';
import IconAnimals from './IconAnimals.vue';
import { invitations, selectedAnimalId } from '../animals/store';
import AppHeader from './AppHeader.vue';

const props = defineProps<{ activeRouteName: string }>();

interface NavItem {
  routeName: string;
  params?: Record<string, string>;
  badge?: number;
  matchNames: string[];
  label: string;
  icon: Component;
}

// Today and History belong to the selected animal; without one they lead to the Animals screen.
const animalParams = computed(() => (selectedAnimalId.value ? { animalId: selectedAnimalId.value } : undefined));

const navItems = computed<NavItem[]>(() => [
  {
    routeName: animalParams.value ? 'today' : 'animals',
    params: animalParams.value,
    matchNames: ['today'],
    label: strings.nav.today,
    icon: IconToday,
  },
  {
    routeName: animalParams.value ? 'history' : 'animals',
    params: animalParams.value,
    matchNames: ['history', 'day-detail'],
    label: strings.nav.history,
    icon: IconHistory,
  },
  {
    routeName: 'animals',
    matchNames: ['animals'],
    label: strings.animals.navLabel,
    icon: IconAnimals,
    badge: invitations.value.length,
  },
]);

const showAnimalPill = computed(() => ['today', 'history', 'day-detail'].includes(props.activeRouteName));

function isActive(item: NavItem): boolean {
  return item.matchNames.includes(props.activeRouteName);
}
</script>

<template>
  <div class="flex min-h-screen flex-col">
    <AppHeader :show-animal="showAnimalPill" />

    <div class="flex flex-1 flex-col md:flex-row">
      <nav class="hidden md:flex md:w-[88px] md:flex-col md:items-center md:gap-2 md:bg-slate-900 md:py-5">
        <router-link
          v-for="item in navItems"
          :key="item.label"
          :to="{ name: item.routeName, params: item.params }"
          data-testid="nav-item"
          class="flex w-16 flex-col items-center gap-1 rounded-xl px-1.5 py-2.5 text-xs"
          :class="isActive(item) ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-200'"
        >
          <component :is="item.icon" class="h-5 w-5" />
          <span>{{ item.label }}</span>
          <span v-if="item.badge" data-testid="nav-badge" class="rounded-full bg-indigo-500 px-1.5 text-[10px] font-semibold text-white">{{ item.badge }}</span>
        </router-link>
      </nav>

      <main class="mx-auto w-full max-w-2xl flex-1 px-4 py-4 pb-20 md:px-8 md:py-6 md:pb-6">
        <slot />
      </main>

      <nav class="fixed inset-x-0 bottom-0 flex bg-slate-900 pb-[calc(env(safe-area-inset-bottom,0px)+0.375rem)] pt-1.5 md:hidden">
        <router-link
          v-for="item in navItems"
          :key="item.label"
          :to="{ name: item.routeName, params: item.params }"
          data-testid="nav-item"
          class="flex flex-1 flex-col items-center gap-0.5 rounded-lg py-1"
          :class="isActive(item) ? 'bg-slate-700 text-white' : 'text-slate-400'"
        >
          <span class="relative">
            <component :is="item.icon" class="h-5 w-5" />
            <span v-if="item.badge" data-testid="nav-badge" class="absolute -right-2 -top-1 h-2.5 w-2.5 rounded-full bg-indigo-400" />
          </span>
          <span class="text-[10px]">{{ item.label }}</span>
        </router-link>
      </nav>
    </div>
  </div>
</template>
