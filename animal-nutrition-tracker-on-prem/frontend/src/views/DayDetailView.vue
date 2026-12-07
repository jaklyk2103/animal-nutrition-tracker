<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { getEntries, type Entry } from '../api/client';
import EntryComposer from '../components/EntryComposer.vue';
import EntryList, { type ListEntry } from '../components/EntryList.vue';
import PlusIcon from '../components/icons/PlusIcon.vue';
import { useEntryComposer } from '../composables/useEntryComposer';
import { useEntryEditing } from '../composables/useEntryEditing';
import { strings } from '../strings';

const props = defineProps<{ date: string }>();

const entries = ref<Entry[]>([]);
const entriesLoading = ref(true);
const error = ref('');

async function refresh() {
  try {
    error.value = '';
    await Promise.all([(async () => (entries.value = await getEntries(props.date)))(), loadLabels()]);
  } catch (err) {
    error.value = err instanceof Error ? err.message : strings.errors.loadEntries;
  } finally {
    entriesLoading.value = false;
  }
}

const onError = (msg: string) => {
  error.value = msg;
};

const { composerOpen, labelOptionsByType, contextHintByType, earlierToilet, nextMix, submitStatus, loadLabels, submit } = useEntryComposer({
  entries,
  day: () => props.date,
  refresh,
  onError,
});

const { handleEdit, handleDelete } = useEntryEditing(refresh, onError);

onMounted(refresh);
</script>

<template>
  <div class="space-y-4">
    <h2 class="text-lg font-semibold text-slate-900">{{ date }}</h2>
    <p v-if="error" class="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{{ error }}</p>
    <EntryList
      :entries="(entries as ListEntry[])"
      :loading="entriesLoading"
      :status="submitStatus"
      @edit="handleEdit"
      @delete="handleDelete"
    />

    <button
      type="button"
      data-testid="new-entry-fab"
      :aria-label="strings.composer.add"
      :title="strings.composer.add"
      class="fixed right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-indigo-600 text-white shadow-lg hover:bg-indigo-700 active:bg-indigo-800 bottom-[calc(env(safe-area-inset-bottom,0px)+4.75rem)] md:bottom-6 md:right-6"
      @click="composerOpen = true"
    >
      <PlusIcon />
    </button>

    <EntryComposer
      v-if="composerOpen"
      :date="date"
      :label-options-by-type="labelOptionsByType"
      :context-hint-by-type="contextHintByType"
      :earlier-toilet="earlierToilet"
      :mix-number="nextMix"
      @close="composerOpen = false"
      @submit="submit"
    />
  </div>
</template>
