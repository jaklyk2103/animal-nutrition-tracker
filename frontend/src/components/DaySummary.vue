<script setup lang="ts">
import { strings } from '../strings';
import type { LabelAmount } from '../api/client';
import SkeletonBlock from './SkeletonBlock.vue';

withDefaults(
  defineProps<{
    food?: LabelAmount[];
    drink?: LabelAmount[];
    date?: string;
    loading?: boolean;
  }>(),
  { food: () => [], drink: () => [], loading: false }
);
</script>

<template>
  <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm" data-testid="day-summary">
    <router-link
      v-if="date"
      :to="{ name: 'day-detail', params: { date } }"
      class="mb-2 block text-sm font-semibold text-indigo-600 hover:underline"
      data-testid="day-summary-date-link"
    >
      {{ date }}
    </router-link>
    <SkeletonBlock
      v-else-if="loading"
      width="30%"
      height="0.875rem"
      class="mb-2"
      data-testid="day-summary-date-skeleton"
    />

    <div class="grid grid-cols-2 gap-4">
      <div data-testid="day-summary-food">
        <div class="mb-1 text-xs font-medium uppercase tracking-wide text-slate-400">
          {{ strings.summary.food }}
        </div>
        <template v-if="loading">
          <SkeletonBlock height="0.875rem" class="mb-1.5" data-testid="day-summary-food-skeleton" />
          <SkeletonBlock width="60%" height="0.875rem" data-testid="day-summary-food-skeleton" />
        </template>
        <template v-else>
          <p v-if="food.length === 0" class="text-sm italic text-slate-400">{{ strings.summary.noneLogged }}</p>
          <p v-for="item in food" :key="item.description" class="text-sm text-slate-700">
            {{ item.description }} — {{ item.grams }}{{ strings.units.grams }}
          </p>
        </template>
      </div>
      <div data-testid="day-summary-drink">
        <div class="mb-1 text-xs font-medium uppercase tracking-wide text-slate-400">
          {{ strings.summary.drink }}
        </div>
        <template v-if="loading">
          <SkeletonBlock height="0.875rem" class="mb-1.5" data-testid="day-summary-drink-skeleton" />
          <SkeletonBlock width="60%" height="0.875rem" data-testid="day-summary-drink-skeleton" />
        </template>
        <template v-else>
          <p v-if="drink.length === 0" class="text-sm italic text-slate-400">{{ strings.summary.noneLogged }}</p>
          <p v-for="item in drink" :key="item.description" class="text-sm text-slate-700">
            {{ item.description }} — {{ item.grams }}{{ strings.units.grams }}
          </p>
        </template>
      </div>
    </div>
  </div>
</template>
