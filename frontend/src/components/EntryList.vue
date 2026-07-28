<script setup lang="ts">
import { strings } from '../strings';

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

const roleLabels: Record<string, string> = {
  prepared: strings.roles.prepared,
  consumed: strings.roles.consumed,
};

const typeLabels: Record<string, string> = {
  FOOD: strings.form.typeFood,
  DRINK: strings.form.typeDrink,
};

function roleLabel(role: string): string {
  return roleLabels[role] ?? role;
}

function typeLabel(type: string): string {
  return typeLabels[type] ?? type;
}
</script>

<template>
  <ul class="space-y-2" data-testid="entry-list">
    <li
      v-for="entry in entries"
      :key="entry.id"
      data-testid="entry-row"
      class="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
    >
      <div class="flex flex-wrap gap-x-2 text-slate-700">
        <span class="font-medium">{{ roleLabel(entry.role) }}</span>
        <span>{{ typeLabel(entry.type) }}</span>
        <span>{{ entry.description }}</span>
        <span v-if="entry.nettoWeightGrams !== undefined"
          >{{ entry.nettoWeightGrams }}{{ strings.units.grams }}</span
        >
        <span v-if="entry.grossWeightGrams !== undefined" class="text-slate-400">
          ({{ strings.form.grossPrefix }} {{ entry.grossWeightGrams }}{{ strings.units.grams }})
        </span>
      </div>
      <div class="flex gap-2">
        <button
          data-testid="edit-button"
          class="text-xs font-medium text-indigo-600"
          @click="$emit('edit', entry)"
        >
          {{ strings.entryList.edit }}
        </button>
        <button
          data-testid="delete-button"
          class="text-xs font-medium text-red-600"
          @click="$emit('delete', { role: entry.role, id: entry.id })"
        >
          {{ strings.entryList.delete }}
        </button>
      </div>
    </li>
  </ul>
</template>
