<script setup lang="ts">
import { computed, ref } from 'vue';
import { strings } from '../strings';
import type { LabelAmount, SnackAmount } from '../api/client';
import SkeletonBlock from './SkeletonBlock.vue';
import ChevronDownIcon from './icons/ChevronDownIcon.vue';
import { computeConsumptionTotals } from '../consumptionTotals';
import { computeNutritionSummary } from '../nutritionTotals';
import { kcalPerPieceFor } from '../snackCatalog';

const props = withDefaults(
  defineProps<{
    food?: LabelAmount[];
    drink?: LabelAmount[];
    snacks?: SnackAmount[];
    date?: string;
    loading?: boolean;
    showTotals?: boolean;
  }>(),
  { food: () => [], drink: () => [], snacks: () => [], loading: false, showTotals: false }
);

const totalsExpanded = ref(false);
const foodTotals = computed(() => computeConsumptionTotals(props.food));
const drinkTotals = computed(() => computeConsumptionTotals(props.drink));
const nutrition = computed(() => computeNutritionSummary(props.food, props.drink, props.snacks));
const snackKcal = computed(() =>
  Math.round(props.snacks.reduce((sum, s) => sum + kcalPerPieceFor(s.description) * s.pieceCount, 0))
);
const hasTotals = computed(
  () =>
    props.showTotals &&
    !props.loading &&
    (props.food.length > 0 || props.drink.length > 0 || props.snacks.length > 0)
);

function toggleTotals(): void {
  totalsExpanded.value = !totalsExpanded.value;
}
</script>

<template>
  <component
    :is="date ? 'router-link' : 'div'"
    :to="date ? { name: 'day-detail', params: { date } } : undefined"
    class="block rounded-xl border border-slate-200 bg-white shadow-sm"
    :class="date ? 'transition hover:border-indigo-300 hover:shadow-md' : ''"
    data-testid="day-summary"
  >
    <div class="p-4" :class="hasTotals ? 'pb-0' : ''">
      <div v-if="date" class="mb-2 text-sm font-semibold text-indigo-600">
        {{ date }}
      </div>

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

    <div v-if="hasTotals" class="mt-3 cursor-pointer border-t border-slate-100" @click.stop.prevent="toggleTotals">
      <button
        type="button"
        data-testid="day-summary-totals-toggle"
        :aria-expanded="totalsExpanded"
        class="flex w-full cursor-pointer items-center justify-between px-4 pt-2 text-xs font-medium uppercase tracking-wide text-slate-400"
        :class="totalsExpanded ? '' : 'pb-4'"
      >
        <span>{{ strings.summary.totals }}</span>
        <ChevronDownIcon class="transition-transform duration-150" :class="totalsExpanded ? 'rotate-180' : ''" />
      </button>
      <div v-if="totalsExpanded" data-testid="day-summary-totals" class="mt-2 grid grid-cols-2 gap-4 px-4">
        <div data-testid="day-summary-totals-food">
          <p v-for="row in foodTotals.categoryTotals" :key="row.category" class="text-sm text-slate-700">
            {{ strings.summary.categories[row.category] }} — {{ row.grams }}{{ strings.units.grams }}
          </p>
          <p v-for="item in foodTotals.other" :key="item.description" class="text-sm text-slate-700">
            {{ item.description }} — {{ item.grams }}{{ strings.units.grams }}
          </p>
          <p v-if="snacks.length > 0" class="text-sm text-slate-700">
            {{ strings.summary.snacks }} — {{ snackKcal }}{{ strings.units.kcal }}
          </p>
        </div>
        <div data-testid="day-summary-totals-drink">
          <p v-for="row in drinkTotals.categoryTotals" :key="row.category" class="text-sm text-slate-700">
            {{ strings.summary.categories[row.category] }} — {{ row.grams }}{{ strings.units.grams }}
          </p>
          <p v-for="item in drinkTotals.other" :key="item.description" class="text-sm text-slate-700">
            {{ item.description }} — {{ item.grams }}{{ strings.units.grams }}
          </p>
        </div>
      </div>
      <div
        v-if="totalsExpanded"
        data-testid="day-summary-nutrition"
        class="mt-2 flex items-center justify-between border-t border-slate-100 px-4 pt-2 pb-4 text-sm font-medium text-slate-700"
      >
        <span>{{ strings.summary.calories }}: {{ nutrition.calories }} {{ strings.units.kcal }}</span>
        <span>{{ strings.summary.fluids }}: {{ nutrition.fluidMl }} {{ strings.units.ml }}</span>
      </div>
    </div>
  </component>
</template>
