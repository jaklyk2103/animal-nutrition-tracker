<script setup lang="ts">
import { selectedAnimal } from '../animals/store';
import { ref, onMounted } from 'vue';
import { getSummary, type SummaryRow } from '../api/client';
import DaySummary from '../components/DaySummary.vue';
import { strings } from '../strings';

const summary = ref<SummaryRow[]>([]);
const summaryLoading = ref(true);
const error = ref('');

onMounted(async () => {
  try {
    summary.value = await getSummary();
  } catch (err) {
    error.value = err instanceof Error ? err.message : strings.errors.loadHistory;
  } finally {
    summaryLoading.value = false;
  }
});
</script>

<template>
  <div class="space-y-4">
    <h2 class="text-lg font-semibold text-slate-900">{{ strings.history.heading }}</h2>
    <p v-if="error" class="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{{ error }}</p>
    <template v-if="summaryLoading">
      <DaySummary v-for="n in 3" :key="n" :loading="true" />
    </template>
    <DaySummary
      v-else
      :factors="selectedAnimal?.factors"
      v-for="row in summary"
      :key="row.date"
      :date="row.date"
      :food="row.food"
      :drink="row.drink"
      :snacks="row.snacks"
      :show-totals="true"
    />
  </div>
</template>
