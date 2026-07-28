<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { getSummary, type SummaryRow } from '../api/client';

const summary = ref<SummaryRow[]>([]);
const error = ref('');

onMounted(async () => {
  try {
    summary.value = await getSummary();
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Failed to load history';
  }
});
</script>

<template>
  <div>
    <h2>History</h2>
    <p v-if="error" class="error">{{ error }}</p>
    <table>
      <thead>
        <tr>
          <th>Date</th>
          <th>Food consumed (g)</th>
          <th>Drink consumed (g)</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in summary" :key="row.date">
          <td>
            <router-link :to="{ name: 'day-detail', params: { date: row.date } }">{{ row.date }}</router-link>
          </td>
          <td>{{ row.foodConsumedGrams }}</td>
          <td>{{ row.drinkConsumedGrams }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.error {
  color: #b91c1c;
}
</style>
