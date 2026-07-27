<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { getEntries, updateEntry, deleteEntry, type Entry } from '../api/client';
import EntryList, { type ListEntry } from '../components/EntryList.vue';

const props = defineProps<{ date: string }>();

const entries = ref<Entry[]>([]);

async function refresh() {
  entries.value = await getEntries(props.date);
}

async function handleEdit(entry: ListEntry) {
  const amountGrams = Number(prompt('New amount (g):', String(entry.amountGrams)));
  if (!Number.isFinite(amountGrams) || amountGrams <= 0) return;
  const payload = entry.description !== undefined
    ? { description: entry.description, amountGrams }
    : { amountGrams };
  await updateEntry(entry.stream, entry.id, payload);
  await refresh();
}

async function handleDelete({ stream, id }: { stream: string; id: string }) {
  await deleteEntry(stream, id);
  await refresh();
}

onMounted(refresh);
</script>

<template>
  <div>
    <h2>{{ date }}</h2>
    <EntryList :entries="(entries as ListEntry[])" @edit="handleEdit" @delete="handleDelete" />
  </div>
</template>
