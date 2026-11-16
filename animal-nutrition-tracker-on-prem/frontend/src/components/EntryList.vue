<script setup lang="ts">
import { ref } from 'vue';
import { strings } from '../strings';
import { localDateString, localTimeString, combineLocalDateAndTime } from '../api/client';
import SkeletonBlock from './SkeletonBlock.vue';
import PencilSquareIcon from './icons/PencilSquareIcon.vue';
import TrashIcon from './icons/TrashIcon.vue';
import CheckIcon from './icons/CheckIcon.vue';
import XMarkIcon from './icons/XMarkIcon.vue';

export interface ListEntry {
  id: string;
  timestamp: string;
  role: string;
  type: string;
  description: string;
  nettoWeightGrams?: number;
  grossWeightGrams?: number;
  pieceCount?: number;
}

export interface EditSubmission {
  id: string;
  role: string;
  type: string;
  description: string;
  timestamp: string;
  nettoWeightGrams?: number;
  grossWeightGrams?: number;
  pieceCount?: number;
}

withDefaults(defineProps<{ entries: ListEntry[]; loading?: boolean }>(), { loading: false });
const emit = defineEmits<{
  edit: [submission: EditSubmission];
  delete: [payload: { role: string; id: string }];
}>();

function roleLabel(role: string): string {
  const roleLabels: Record<string, string> = {
    prepared: strings.roles.prepared,
    consumed: strings.roles.consumed,
  };
  return roleLabels[role] ?? role;
}

function typeLabel(type: string): string {
  const typeLabels: Record<string, string> = {
    FOOD: strings.form.typeFood,
    DRINK: strings.form.typeDrink,
    SNACK: strings.form.typeSnack,
  };
  return typeLabels[type] ?? type;
}

const editingId = ref<string | null>(null);
const editAmount = ref('');
const editTime = ref('');
const confirmingDeleteId = ref<string | null>(null);

function startEdit(entry: ListEntry) {
  editingId.value = entry.id;
  editAmount.value = String(entry.grossWeightGrams ?? entry.nettoWeightGrams ?? entry.pieceCount ?? '');
  editTime.value = localTimeString(new Date(entry.timestamp));
  confirmingDeleteId.value = null;
}

function confirmDelete(entry: ListEntry) {
  confirmingDeleteId.value = null;
  emit('delete', { role: entry.role, id: entry.id });
}

function cancelEdit() {
  editingId.value = null;
}

function saveEdit(entry: ListEntry) {
  const amountValue = Number(editAmount.value);
  if (!editAmount.value || !Number.isFinite(amountValue) || amountValue <= 0 || !editTime.value) {
    return;
  }
  const entryDate = localDateString(new Date(entry.timestamp));
  const timestamp = combineLocalDateAndTime(entryDate, editTime.value);
  const base = { id: entry.id, role: entry.role, type: entry.type, description: entry.description, timestamp };
  const submission: EditSubmission =
    entry.pieceCount !== undefined
      ? { ...base, pieceCount: amountValue }
      : entry.grossWeightGrams !== undefined
        ? { ...base, grossWeightGrams: amountValue }
        : { ...base, nettoWeightGrams: amountValue };
  emit('edit', submission);
  editingId.value = null;
}
</script>

<template>
  <ul class="space-y-1.5" data-testid="entry-list">
    <template v-if="loading">
      <li
        v-for="n in 3"
        :key="n"
        data-testid="entry-row-skeleton"
        class="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
      >
        <div class="flex items-center justify-between">
          <SkeletonBlock width="55%" height="0.875rem" />
          <SkeletonBlock width="2.5rem" height="0.75rem" />
        </div>
      </li>
    </template>
    <li
      v-else
      v-for="entry in entries"
      :key="entry.id"
      data-testid="entry-row"
      class="rounded-lg border border-slate-200 bg-white px-3 py-1 text-sm"
    >
      <div v-if="editingId === entry.id" class="flex flex-wrap items-end gap-2" data-testid="edit-row">
        <label class="text-xs text-slate-600">
          {{
            entry.pieceCount !== undefined
              ? strings.form.pieceCount
              : entry.grossWeightGrams !== undefined
                ? strings.form.grossWeight
                : strings.form.amount
          }}
          <input
            data-testid="edit-amount-input"
            v-model="editAmount"
            type="number"
            min="0"
            step="any"
            class="mt-1 block w-24 rounded-md border border-slate-300 px-2 py-1 text-sm text-slate-900"
          />
        </label>
        <label class="text-xs text-slate-600">
          {{ strings.form.time }}
          <input
            data-testid="edit-time-input"
            v-model="editTime"
            type="time"
            class="mt-1 block rounded-md border border-slate-300 px-2 py-1 text-sm text-slate-900"
          />
        </label>
        <button
          data-testid="save-edit-button"
          :aria-label="strings.entryList.save"
          :title="strings.entryList.save"
          class="flex h-9 w-9 items-center justify-center rounded-md text-indigo-600 hover:bg-indigo-50"
          @click="saveEdit(entry)"
        >
          <CheckIcon />
        </button>
        <button
          data-testid="cancel-edit-button"
          :aria-label="strings.entryList.cancel"
          :title="strings.entryList.cancel"
          class="flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100"
          @click="cancelEdit"
        >
          <XMarkIcon />
        </button>
      </div>
      <div v-else class="flex items-center justify-between">
        <div class="flex min-w-0 flex-1 items-baseline gap-2 pr-2">
          <span class="shrink-0 text-xs tabular-nums text-slate-500">{{ localTimeString(new Date(entry.timestamp)) }}</span>
          <span class="min-w-0 truncate text-slate-800">
            <span class="font-medium">{{ entry.description }}</span>
            <span v-if="entry.pieceCount !== undefined" class="ml-1">{{ entry.pieceCount }} {{ strings.units.pieces }}</span>
            <span v-if="entry.nettoWeightGrams !== undefined" class="ml-1"
              >{{ entry.nettoWeightGrams }}{{ strings.units.grams }}</span
            >
            <span v-if="entry.grossWeightGrams !== undefined" class="ml-1 text-slate-500">
              ({{ strings.form.grossPrefix }} {{ entry.grossWeightGrams }}{{ strings.units.grams }})
            </span>
          </span>
          <span
            class="shrink-0 rounded-full px-2 text-[11px] font-medium"
            :class="entry.role === 'consumed' ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-100 text-slate-600'"
            >{{ roleLabel(entry.role) }}</span
          >
        </div>
        <div
          v-if="confirmingDeleteId === entry.id"
          class="flex items-center gap-1"
          data-testid="delete-confirmation"
        >
          <span class="text-xs font-medium text-red-600">{{ strings.entryList.deleteQuestion }}</span>
          <button
            data-testid="confirm-delete-button"
            :aria-label="strings.entryList.delete"
            :title="strings.entryList.delete"
            class="flex h-9 w-9 items-center justify-center rounded-md text-red-600 hover:bg-red-50"
            @click="confirmDelete(entry)"
          >
            <CheckIcon />
          </button>
          <button
            data-testid="cancel-delete-button"
            :aria-label="strings.entryList.cancel"
            :title="strings.entryList.cancel"
            class="flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100"
            @click="confirmingDeleteId = null"
          >
            <XMarkIcon />
          </button>
        </div>
        <div v-else class="flex gap-1">
          <button
            data-testid="edit-button"
            :aria-label="strings.entryList.edit"
            :title="strings.entryList.edit"
            class="flex h-9 w-9 items-center justify-center rounded-md text-indigo-600 hover:bg-indigo-50"
            @click="startEdit(entry)"
          >
            <PencilSquareIcon />
          </button>
          <button
            data-testid="delete-button"
            :aria-label="strings.entryList.delete"
            :title="strings.entryList.delete"
            class="flex h-9 w-9 items-center justify-center rounded-md text-red-600 hover:bg-red-50"
            @click="confirmingDeleteId = entry.id"
          >
            <TrashIcon />
          </button>
        </div>
      </div>
    </li>
  </ul>
</template>
