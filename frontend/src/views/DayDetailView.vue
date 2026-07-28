<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { getEntries, type Entry } from '../api/client';
import EntryList, { type ListEntry } from '../components/EntryList.vue';
import { useEntryEditing } from '../composables/useEntryEditing';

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

const { handleEdit, handleDelete } = useEntryEditing(refresh, (msg) => {
  error.value = msg;
});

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
