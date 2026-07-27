<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { getSummary, type SummaryRow } from '../api/client';

const summary = ref<SummaryRow[]>([]);

onMounted(async () => {
  summary.value = await getSummary();
});
</script>

<template>
  <div>
    <h2>History</h2>
    <table>
      <thead>
        <tr>
          <th>Date</th>
          <th>Food eaten (g)</th>
          <th>Fluids drunk (g)</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in summary" :key="row.date">
          <td>
            <router-link :to="{ name: 'day-detail', params: { date: row.date } }">{{ row.date }}</router-link>
          </td>
          <td>{{ row.foodEatenGrams }}</td>
          <td>{{ row.fluidDrunkGrams }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
