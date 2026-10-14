<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { getEntries, type Entry } from '../api/client';
import EntryList, { type ListEntry } from '../components/EntryList.vue';
import { useEntryEditing } from '../composables/useEntryEditing';
import { strings } from '../strings';

const props = defineProps<{ date: string }>();

const entries = ref<Entry[]>([]);
const entriesLoading = ref(true);
const error = ref('');

async function refresh() {
  try {
    error.value = '';
    entries.value = await getEntries(props.date);
  } catch (err) {
    error.value = err instanceof Error ? err.message : strings.errors.loadEntries;
  } finally {
    entriesLoading.value = false;
  }
}

const { handleEdit, handleDelete } = useEntryEditing(refresh, (msg) => {
  error.value = msg;
});

onMounted(refresh);
</script>

<template>
  <div class="space-y-4">
    <h2 class="text-lg font-semibold text-slate-900">{{ date }}</h2>
    <p v-if="error" class="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{{ error }}</p>
    <EntryList :entries="(entries as ListEntry[])" :loading="entriesLoading" @edit="handleEdit" @delete="handleDelete" />
  </div>
</template>
