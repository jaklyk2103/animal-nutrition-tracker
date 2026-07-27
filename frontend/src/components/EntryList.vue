<script setup lang="ts">
export interface ListEntry {
  id: string;
  timestamp: string;
  stream: string;
  description?: string;
  amountGrams: number;
}

defineProps<{ entries: ListEntry[] }>();
defineEmits<{
  edit: [entry: ListEntry];
  delete: [payload: { stream: string; id: string }];
}>();
</script>

<template>
  <ul class="entry-list">
    <li v-for="entry in entries" :key="entry.id" data-testid="entry-row">
      <span>{{ entry.stream }}</span>
      <span v-if="entry.description">{{ entry.description }}</span>
      <span>{{ entry.amountGrams }}g</span>
      <button data-testid="edit-button" @click="$emit('edit', entry)">Edit</button>
      <button
        data-testid="delete-button"
        @click="$emit('delete', { stream: entry.stream, id: entry.id })"
      >
        Delete
      </button>
    </li>
  </ul>
</template>
