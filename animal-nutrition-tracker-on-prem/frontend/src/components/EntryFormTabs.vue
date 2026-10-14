<script setup lang="ts">
import { computed, ref } from 'vue';
import { strings } from '../strings';
import EntryForm, { type SubmitStatus } from './EntryForm.vue';
import type { EntryType, Role } from '../api/client';

withDefaults(
  defineProps<{
    labelOptionsByType?: Partial<Record<EntryType, string[]>>;
    contextHintByType?: Partial<Record<EntryType, string>>;
    preparedStatus?: SubmitStatus;
    consumedStatus?: SubmitStatus;
  }>(),
  {
    labelOptionsByType: () => ({ FOOD: [], DRINK: [] }),
    contextHintByType: () => ({ FOOD: '', DRINK: '' }),
    preparedStatus: 'idle',
    consumedStatus: 'idle',
  }
);

const emit = defineEmits<{
  submit: [
    role: Role,
    payload: {
      type: EntryType;
      description: string;
      timestamp: string;
      nettoWeightGrams?: number;
      grossWeightGrams?: number;
      pieceCount?: number;
    }
  ];
}>();

const activeRole = ref<Role>('prepared');

const tabs = computed<Array<{ role: Role; label: string }>>(() => [
  { role: 'prepared', label: strings.roles.prepared },
  { role: 'consumed', label: strings.roles.consumed },
]);
</script>

<template>
  <div>
    <div class="mb-4 flex rounded-lg bg-slate-100 p-1" role="tablist">
      <button
        v-for="tab in tabs"
        :key="tab.role"
        type="button"
        data-testid="entry-form-tab"
        role="tab"
        :aria-selected="activeRole === tab.role"
        class="flex-1 rounded-md px-3 py-2.5 text-sm font-medium transition-colors"
        :class="activeRole === tab.role ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'"
        @click="activeRole = tab.role"
      >
        {{ tab.label }}
      </button>
    </div>

    <div v-show="activeRole === 'prepared'" data-testid="prepared-panel">
      <EntryForm role="prepared" :status="preparedStatus" @submit="(payload) => emit('submit', 'prepared', payload)" />
    </div>
    <div v-show="activeRole === 'consumed'" data-testid="consumed-panel">
      <EntryForm
        role="consumed"
        :label-options-by-type="labelOptionsByType"
        :context-hint-by-type="contextHintByType"
        :status="consumedStatus"
        @submit="(payload) => emit('submit', 'consumed', payload)"
      />
    </div>
  </div>
</template>
