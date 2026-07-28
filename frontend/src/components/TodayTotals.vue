<script setup lang="ts">
defineProps<{
  foodConsumedGrams: number;
  drinkConsumedGrams: number;
}>();
</script>

<template>
  <div class="today-totals">
    <p>Food consumed today: {{ foodConsumedGrams }}g</p>
    <p>Drink consumed today: {{ drinkConsumedGrams }}g</p>
  </div>
</template>
