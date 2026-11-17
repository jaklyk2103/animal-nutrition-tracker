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
const openId = ref<string | null>(null);

function toggleActions(entry: ListEntry) {
  openId.value = openId.value === entry.id ? null : entry.id;
  confirmingDeleteId.value = null;
}

function amountOf(entry: ListEntry): { value: number; unit: string; sub: string } {
  if (entry.pieceCount !== undefined) return { value: entry.pieceCount, unit: strings.units.pieces, sub: '' };
  if (entry.nettoWeightGrams !== undefined) {
    const sub =
      entry.grossWeightGrams !== undefined
        ? `${strings.form.grossPrefix} ${entry.grossWeightGrams}${strings.units.grams}`
        : '';
    return { value: entry.nettoWeightGrams, unit: strings.units.grams, sub };
  }
  return { value: entry.grossWeightGrams ?? 0, unit: `${strings.units.grams} ${strings.form.grossPrefix}`, sub: '' };
}

function startEdit(entry: ListEntry) {
  editingId.value = entry.id;
  openId.value = null;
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
  <ul data-testid="entry-list">
    <template v-if="loading">
      <li v-for="n in 3" :key="n" data-testid="entry-row-skeleton" class="flex gap-2.5">
        <div class="w-11 shrink-0" />
        <div class="mb-2 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-3">
          <div class="flex items-center justify-between">
            <SkeletonBlock width="55%" height="0.875rem" />
            <SkeletonBlock width="2.5rem" height="1.25rem" />
          </div>
        </div>
      </li>
    </template>
    <li v-else v-for="(entry, index) in entries" :key="entry.id" data-testid="entry-row" class="flex items-stretch gap-2.5">
      <div class="flex w-11 shrink-0 flex-col items-center">
        <span class="pt-3.5 text-xs font-semibold leading-4 tabular-nums text-slate-600" data-testid="entry-time">{{
          localTimeString(new Date(entry.timestamp))
        }}</span>
        <span v-if="index < entries.length - 1" class="mt-1 w-0.5 flex-1 bg-slate-200" aria-hidden="true" />
      </div>
      <div class="flex w-3 shrink-0 justify-center" aria-hidden="true">
        <span
          class="mt-4 h-3 w-3 rounded-full border-2"
          :class="entry.role === 'consumed' ? 'border-indigo-600 bg-indigo-600' : 'border-slate-500 bg-white'"
        />
      </div>

      <div
        class="mb-2 min-w-0 flex-1 rounded-xl border px-3 py-2"
        :class="entry.role === 'consumed' ? 'border-indigo-200 bg-indigo-50' : 'border-slate-200 bg-white'"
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
              class="mt-1 block w-24 rounded-md border border-slate-300 bg-white px-2 py-1 text-sm text-slate-900"
            />
          </label>
          <label class="text-xs text-slate-600">
            {{ strings.form.time }}
            <input
              data-testid="edit-time-input"
              v-model="editTime"
              type="time"
              class="mt-1 block rounded-md border border-slate-300 bg-white px-2 py-1 text-sm text-slate-900"
            />
          </label>
          <button
            data-testid="save-edit-button"
            :aria-label="strings.entryList.save"
            :title="strings.entryList.save"
            class="flex h-9 w-9 items-center justify-center rounded-md text-indigo-600 hover:bg-indigo-100"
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

        <template v-else>
          <div class="flex items-center gap-2">
            <div class="min-w-0 flex-1">
              <div class="text-sm font-semibold leading-[18px] text-slate-900" data-testid="entry-description">
                {{ entry.description }}
              </div>
              <div
                class="text-xs font-semibold"
                :class="entry.role === 'consumed' ? 'text-indigo-700' : 'text-slate-600'"
              >
                {{ roleLabel(entry.role) }}
              </div>
            </div>
            <div class="shrink-0 text-right" data-testid="entry-amount">
              <div class="text-xl font-bold leading-[22px] tabular-nums text-slate-900">{{ amountOf(entry).value }}</div>
              <div class="text-[11px] font-semibold text-slate-600">{{ amountOf(entry).unit }}</div>
              <div v-if="amountOf(entry).sub" class="text-[11px] text-slate-500">{{ amountOf(entry).sub }}</div>
            </div>
            <button
              type="button"
              data-testid="entry-actions-toggle"
              :aria-expanded="openId === entry.id"
              :aria-label="`${strings.entryList.edit} / ${strings.entryList.delete}`"
              class="-mr-1 flex h-11 w-9 shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100"
              @click="toggleActions(entry)"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <circle cx="12" cy="5" r="1.6" />
                <circle cx="12" cy="12" r="1.6" />
                <circle cx="12" cy="19" r="1.6" />
              </svg>
            </button>
          </div>

          <div
            v-if="openId === entry.id"
            class="mt-1 flex items-center justify-end gap-1 border-t border-slate-200/70 pt-1"
            data-testid="entry-actions"
          >
            <template v-if="confirmingDeleteId === entry.id">
              <span class="text-xs font-medium text-red-600" data-testid="delete-confirmation">{{
                strings.entryList.deleteQuestion
              }}</span>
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
            </template>
            <template v-else>
              <button
                data-testid="edit-button"
                :aria-label="strings.entryList.edit"
                :title="strings.entryList.edit"
                class="flex h-9 items-center gap-1 rounded-md px-2 text-sm font-medium text-indigo-700 hover:bg-indigo-100"
                @click="startEdit(entry)"
              >
                <PencilSquareIcon />
                {{ strings.entryList.edit }}
              </button>
              <button
                data-testid="delete-button"
                :aria-label="strings.entryList.delete"
                :title="strings.entryList.delete"
                class="flex h-9 items-center gap-1 rounded-md px-2 text-sm font-medium text-red-600 hover:bg-red-50"
                @click="confirmingDeleteId = entry.id"
              >
                <TrashIcon />
                {{ strings.entryList.delete }}
              </button>
            </template>
          </div>
        </template>
      </div>
    </li>
  </ul>
</template>
