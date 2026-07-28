<script setup lang="ts">
export interface ListEntry {
  id: string;
  timestamp: string;
  role: string;
  type: string;
  description: string;
  nettoWeightGrams?: number;
  grossWeightGrams?: number;
}

defineProps<{ entries: ListEntry[] }>();
defineEmits<{
  edit: [entry: ListEntry];
  delete: [payload: { role: string; id: string }];
}>();
</script>

<template>
  <ul class="entry-list">
    <li v-for="entry in entries" :key="entry.id" data-testid="entry-row">
      <span>{{ entry.role }}</span>
      <span>{{ entry.type }}</span>
      <span>{{ entry.description }}</span>
      <span v-if="entry.nettoWeightGrams !== undefined">{{ entry.nettoWeightGrams }}g</span>
      <span v-if="entry.grossWeightGrams !== undefined">(gross {{ entry.grossWeightGrams }}g)</span>
      <button data-testid="edit-button" @click="$emit('edit', entry)">Edit</button>
      <button
        data-testid="delete-button"
        @click="$emit('delete', { role: entry.role, id: entry.id })"
      >
        Delete
      </button>
    </li>
  </ul>
</template>
