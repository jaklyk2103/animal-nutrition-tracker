<script setup lang="ts">
defineProps<{
  foodEatenGrams: number;
  fluidDrunkGrams: number;
}>();
</script>

<template>
  <div class="today-totals">
    <p>Food eaten today: {{ foodEatenGrams }}g</p>
    <p>Fluids drunk today: {{ fluidDrunkGrams }}g</p>
  </div>
</template>
