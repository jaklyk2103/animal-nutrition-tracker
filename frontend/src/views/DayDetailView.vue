<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { getEntries, updateEntry, deleteEntry, type Entry, type EntryType, type Role } from '../api/client';
import EntryList, { type ListEntry } from '../components/EntryList.vue';

const props = defineProps<{ date: string }>();

const entries = ref<Entry[]>([]);
const error = ref('');

async function refresh() {
  try {
    error.value = '';
    entries.value = await getEntries(props.date);
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Failed to load entries';
  }
}

async function handleEdit(entry: ListEntry) {
  const current = entry.nettoWeightGrams ?? entry.grossWeightGrams ?? 0;
  const input = Number(prompt('New amount (g):', String(current)));
  if (!Number.isFinite(input) || input <= 0) return;
  const type = entry.type as EntryType;
  const payload =
    entry.nettoWeightGrams !== undefined
      ? { type, description: entry.description, nettoWeightGrams: input }
      : { type, description: entry.description, grossWeightGrams: input };
  try {
    error.value = '';
    await updateEntry(entry.role as Role, entry.id, payload);
    await refresh();
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Failed to update entry';
  }
}

async function handleDelete({ role, id }: { role: string; id: string }) {
  try {
    error.value = '';
    await deleteEntry(role as Role, id);
    await refresh();
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Failed to delete entry';
  }
}

onMounted(refresh);
</script>

<template>
  <div>
    <h2>{{ date }}</h2>
    <p v-if="error" class="error">{{ error }}</p>
    <EntryList :entries="(entries as ListEntry[])" @edit="handleEdit" @delete="handleDelete" />
  </div>
</template>

<style scoped>
.error {
  color: #b91c1c;
}
</style>
