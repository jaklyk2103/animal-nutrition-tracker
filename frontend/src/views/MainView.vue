<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import {
  getEntries,
  getSummary,
  createEntry,
  updateEntry as apiUpdateEntry,
  deleteEntry as apiDeleteEntry,
  localDateString,
  type Entry,
} from '../api/client';
import EntryForm from '../components/EntryForm.vue';
import TodayTotals from '../components/TodayTotals.vue';
import EntryList, { type ListEntry } from '../components/EntryList.vue';

const entries = ref<Entry[]>([]);
const foodEatenGrams = ref(0);
const fluidDrunkGrams = ref(0);
const error = ref('');

const lastFoodPreparedLabel = computed(() => describeLatest('food-prepared'));
const lastFluidPouredLabel = computed(() => describeLatest('fluid-poured'));

function describeLatest(stream: string): string {
  const matches = entries.value.filter((e) => e.stream === stream);
  if (matches.length === 0) return '';
  const latest = matches[matches.length - 1];
  return `Most recent: ${latest.description} (${latest.amountGrams}g)`;
}

async function loadEntries() {
  entries.value = await getEntries(localDateString());
}

async function loadTodaySummary() {
  const todayLocal = localDateString();
  const summary = await getSummary();
  const today = summary.find((row) => row.date === todayLocal);
  foodEatenGrams.value = today?.foodEatenGrams ?? 0;
  fluidDrunkGrams.value = today?.fluidDrunkGrams ?? 0;
}

async function refresh() {
  try {
    error.value = '';
    await Promise.all([loadEntries(), loadTodaySummary()]);
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Failed to load data';
  }
}

async function submit(stream: string, payload: { description?: string; amountGrams: number }) {
  try {
    error.value = '';
    await createEntry(stream, payload);
    await refresh();
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Failed to save entry';
  }
}

async function handleEdit(entry: ListEntry) {
  const amountGrams = Number(prompt('New amount (g):', String(entry.amountGrams)));
  if (!Number.isFinite(amountGrams) || amountGrams <= 0) return;
  const payload = entry.description !== undefined
    ? { description: entry.description, amountGrams }
    : { amountGrams };
  try {
    error.value = '';
    await apiUpdateEntry(entry.stream, entry.id, payload);
    await refresh();
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Failed to update entry';
  }
}

async function handleDelete({ stream, id }: { stream: string; id: string }) {
  try {
    error.value = '';
    await apiDeleteEntry(stream, id);
    await refresh();
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Failed to delete entry';
  }
}

onMounted(refresh);
</script>

<template>
  <div>
    <p v-if="error" class="error">{{ error }}</p>
    <TodayTotals :food-eaten-grams="foodEatenGrams" :fluid-drunk-grams="fluidDrunkGrams" />

    <EntryForm
      label="Food prepared"
      with-description
      submit-label="Log prepared"
      @submit="(payload) => submit('food-prepared', payload)"
    />
    <EntryForm
      label="Food eaten"
      :context-label="lastFoodPreparedLabel"
      submit-label="Log eaten"
      @submit="(payload) => submit('food-eaten', payload)"
    />
    <EntryForm
      label="Fluid poured"
      with-description
      submit-label="Log poured"
      @submit="(payload) => submit('fluid-poured', payload)"
    />
    <EntryForm
      label="Fluid drunk"
      :context-label="lastFluidPouredLabel"
      submit-label="Log drunk"
      @submit="(payload) => submit('fluid-drunk', payload)"
    />

    <h2>Today</h2>
    <EntryList :entries="(entries as ListEntry[])" @edit="handleEdit" @delete="handleDelete" />
  </div>
</template>

<style scoped>
.error {
  color: #b91c1c;
}
</style>
