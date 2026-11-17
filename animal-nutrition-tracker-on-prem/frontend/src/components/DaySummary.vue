<script setup lang="ts">
import { computed, ref } from 'vue';
import { strings } from '../strings';
import type { Factors, LabelAmount, SnackAmount } from '../api/client';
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
    /** The animal's calorie/fluid factors; the app defaults apply without them. */
    factors?: Factors;
    loading?: boolean;
    /** Makes the stats row expand into the per-label amounts and category totals. */
    showTotals?: boolean;
  }>(),
  { food: () => [], drink: () => [], snacks: () => [], loading: false, showTotals: false }
);

const expanded = ref(false);
const foodTotals = computed(() => computeConsumptionTotals(props.food));
const drinkTotals = computed(() => computeConsumptionTotals(props.drink));
const nutrition = computed(() => computeNutritionSummary(props.food, props.drink, props.snacks, props.factors));
const snackCount = computed(() => props.snacks.reduce((sum, s) => sum + s.pieceCount, 0));
const snackKcal = computed(() =>
  Math.round(props.snacks.reduce((sum, s) => sum + kcalPerPieceFor(s.description) * s.pieceCount, 0))
);
const expandable = computed(
  () =>
    props.showTotals &&
    !props.loading &&
    (props.food.length > 0 || props.drink.length > 0 || props.snacks.length > 0)
);

function toggle(): void {
  if (expandable.value) expanded.value = !expanded.value;
}
</script>

<template>
  <div class="rounded-xl border border-slate-200 bg-white shadow-sm" data-testid="day-summary">
    <router-link
      v-if="date"
      :to="{ name: 'day-detail', params: { date } }"
      data-testid="day-summary-date-link"
      class="flex min-h-11 items-center justify-between rounded-t-xl border-b border-slate-100 px-4 text-sm font-semibold text-indigo-700 hover:bg-indigo-50"
    >
      <span>{{ date }}</span>
      <span aria-hidden="true">›</span>
    </router-link>

    <component
      :is="expandable ? 'button' : 'div'"
      :type="expandable ? 'button' : undefined"
      :aria-expanded="expandable ? expanded : undefined"
      data-testid="day-summary-totals-toggle"
      class="block w-full px-4 py-3 text-left"
      :class="expandable ? 'cursor-pointer' : ''"
      @click="toggle"
    >
      <div class="grid grid-cols-3 gap-2" data-testid="day-summary-stats">
        <div data-testid="day-summary-calories">
          <div class="text-xs font-medium text-slate-500">{{ strings.summary.calories }}</div>
          <SkeletonBlock v-if="loading" height="1.75rem" width="4rem" data-testid="day-summary-stat-skeleton" />
          <div v-else class="text-2xl font-bold leading-8 text-slate-900">
            {{ nutrition.calories }} <span class=" text-sm font-medium text-slate-500">{{ strings.units.kcal }}</span>
          </div>
        </div>
        <div data-testid="day-summary-fluids">
          <div class="text-xs font-medium text-slate-500">{{ strings.summary.fluids }}</div>
          <SkeletonBlock v-if="loading" height="1.75rem" width="3.5rem" data-testid="day-summary-stat-skeleton" />
          <div v-else class="text-2xl font-bold leading-8 text-slate-900">
            {{ nutrition.fluidMl }} <span class=" text-sm font-medium text-slate-500">{{ strings.units.ml }}</span>
          </div>
        </div>
        <div data-testid="day-summary-snacks">
          <div class="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{{ strings.summary.snacks }}</span>
            <ChevronDownIcon
              v-if="expandable"
              class="transition-transform duration-150"
              :class="expanded ? 'rotate-180' : ''"
            />
          </div>
          <SkeletonBlock v-if="loading" height="1.75rem" width="2rem" data-testid="day-summary-stat-skeleton" />
          <div v-else class="text-2xl font-bold leading-8 text-slate-900">{{ snackCount }}</div>
        </div>
      </div>
    </component>

    <div
      v-if="expandable && expanded"
      data-testid="day-summary-totals"
      class="grid cursor-pointer grid-cols-2 gap-4 border-t border-slate-100 px-4 py-3"
      @click="toggle"
    >
      <div>
        <div class="mb-1 text-xs font-medium uppercase tracking-wide text-slate-500">{{ strings.summary.food }}</div>
        <div data-testid="day-summary-food">
          <p v-if="food.length === 0" class="text-sm italic text-slate-500">{{ strings.summary.noneLogged }}</p>
          <p v-for="item in food" :key="item.description" class="text-sm text-slate-700">
            {{ item.description }} — {{ item.grams }}{{ strings.units.grams }}
          </p>
        </div>
        <div class="mt-2 border-t border-slate-100 pt-2" data-testid="day-summary-totals-food">
          <p v-for="row in foodTotals.categoryTotals" :key="row.category" class="text-sm font-medium text-slate-700">
            {{ strings.summary.categories[row.category] }} — {{ row.grams }}{{ strings.units.grams }}
          </p>
          <p v-for="item in foodTotals.other" :key="item.description" class="text-sm font-medium text-slate-700">
            {{ item.description }} — {{ item.grams }}{{ strings.units.grams }}
          </p>
          <p v-if="snacks.length > 0" class="text-sm font-medium text-slate-700">
            {{ strings.summary.snacks }} — {{ snackKcal }}{{ strings.units.kcal }}
          </p>
        </div>
      </div>
      <div>
        <div class="mb-1 text-xs font-medium uppercase tracking-wide text-slate-500">{{ strings.summary.drink }}</div>
        <div data-testid="day-summary-drink">
          <p v-if="drink.length === 0" class="text-sm italic text-slate-500">{{ strings.summary.noneLogged }}</p>
          <p v-for="item in drink" :key="item.description" class="text-sm text-slate-700">
            {{ item.description }} — {{ item.grams }}{{ strings.units.grams }}
          </p>
        </div>
        <div class="mt-2 border-t border-slate-100 pt-2" data-testid="day-summary-totals-drink">
          <p v-for="row in drinkTotals.categoryTotals" :key="row.category" class="text-sm font-medium text-slate-700">
            {{ strings.summary.categories[row.category] }} — {{ row.grams }}{{ strings.units.grams }}
          </p>
          <p v-for="item in drinkTotals.other" :key="item.description" class="text-sm font-medium text-slate-700">
            {{ item.description }} — {{ item.grams }}{{ strings.units.grams }}
          </p>
        </div>
      </div>
    </div>
  </div>
</template>
