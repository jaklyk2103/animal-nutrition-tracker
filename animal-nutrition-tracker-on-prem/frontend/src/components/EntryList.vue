<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { strings } from '../strings';
import { localDateString, localTimeString, combineLocalDateAndTime } from '../api/client';
import { LOOK_CLASSES, TOILET_TYPE_LOOK, isToiletType } from '../entryKinds';
import { describeFood } from '../foodTypes';
import KindIcon from './icons/KindIcon.vue';
import SkeletonBlock from './SkeletonBlock.vue';
import PencilSquareIcon from './icons/PencilSquareIcon.vue';
import TrashIcon from './icons/TrashIcon.vue';
import CheckIcon from './icons/CheckIcon.vue';
import XMarkIcon from './icons/XMarkIcon.vue';

export type SubmitStatus = 'idle' | 'pending' | 'success' | 'error';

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

const props = withDefaults(defineProps<{ entries: ListEntry[]; loading?: boolean; date?: string; status?: SubmitStatus }>(), {
  loading: false,
  status: 'idle',
});
const emit = defineEmits<{
  edit: [submission: EditSubmission];
  delete: [payload: { role: string; id: string }];
}>();

function roleLabel(role: string): string {
  const roleLabels: Record<string, string> = {
    prepared: strings.roles.prepared,
    consumed: strings.roles.consumed,
    excreted: strings.roles.excreted,
  };
  return roleLabels[role] ?? role;
}

function typeLabel(type: string): string {
  const typeLabels: Record<string, string> = {
    FOOD: strings.form.typeFood,
    DRINK: strings.form.typeDrink,
    SNACK: strings.form.typeSnack,
    PEE: strings.form.typePee,
    POOP: strings.form.typePoop,
    VOMIT: strings.form.typeVomit,
  };
  return typeLabels[type] ?? type;
}

const preparedCount = computed(() => props.entries.filter((e) => e.role === 'prepared').length);
const consumedCount = computed(() => props.entries.filter((e) => e.role === 'consumed').length);
// Vomiting is stored like the toilet entries but shown as its own "other" kind.
const otherCount = computed(() => props.entries.filter((e) => e.type === 'VOMIT').length);
const excretedCount = computed(() => props.entries.filter((e) => e.role === 'excreted').length - otherCount.value);

/** Toilet entries have no description: they are named after what happened. */
function nameOf(entry: ListEntry): string {
  if (entry.role === 'excreted') return typeLabel(entry.type);
  return entry.type === 'FOOD' ? describeFood(entry.description) : entry.description;
}
const dateLabel = computed(() =>
  props.date
    ? new Date(`${props.date}T00:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
    : ''
);

const editingId = ref<string | null>(null);
const editAmount = ref('');
const editTime = ref('');
const confirmingDeleteId = ref<string | null>(null);
const openId = ref<string | null>(null);

function toggleActions(entry: ListEntry) {
  openId.value = openId.value === entry.id ? null : entry.id;
  confirmingDeleteId.value = null;
}

function askDelete(entry: ListEntry) {
  openId.value = null;
  confirmingDeleteId.value = entry.id;
}

function closeMenuOnOutsideClick(event: MouseEvent) {
  if (openId.value && !(event.target as Element | null)?.closest('[data-entry-menu]')) openId.value = null;
}
function closeMenuOnEscape(event: KeyboardEvent) {
  if (event.key === 'Escape') openId.value = null;
}
onMounted(() => {
  document.addEventListener('click', closeMenuOnOutsideClick);
  document.addEventListener('keydown', closeMenuOnEscape);
});
onBeforeUnmount(() => {
  document.removeEventListener('click', closeMenuOnOutsideClick);
  document.removeEventListener('keydown', closeMenuOnEscape);
});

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
  const toilet = isToiletType(entry.type);
  const amountValue = Number(editAmount.value);
  if (!editTime.value || (!toilet && (!editAmount.value || !Number.isFinite(amountValue) || amountValue <= 0))) {
    return;
  }
  const entryDate = localDateString(new Date(entry.timestamp));
  const timestamp = combineLocalDateAndTime(entryDate, editTime.value);
  const base = { id: entry.id, role: entry.role, type: entry.type, description: entry.description, timestamp };
  const submission: EditSubmission = toilet
    ? base
    : entry.pieceCount !== undefined
      ? { ...base, pieceCount: amountValue }
      : entry.grossWeightGrams !== undefined
        ? { ...base, grossWeightGrams: amountValue }
        : { ...base, nettoWeightGrams: amountValue };
  emit('edit', submission);
  editingId.value = null;
}
</script>

<template>
  <section class="rounded-xl border border-slate-200 bg-white shadow-sm" data-testid="entries-section">
    <div class="space-y-2 rounded-t-xl border-b border-slate-200 bg-slate-100 px-4 py-3" data-testid="entries-header">
      <div class="flex items-baseline justify-between gap-2">
        <h2 class="flex items-center gap-2 text-[17px] font-bold leading-6 text-slate-900">
          {{ strings.entryList.title }}
          <span role="status" class="flex h-5 w-5 items-center justify-center" :aria-label="status === 'idle' ? undefined : strings.entryList.status[status]">
            <span v-if="status === 'pending'" data-testid="status-spinner" class="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-600"></span>
            <CheckIcon v-else-if="status === 'success'" data-testid="status-success" class="text-emerald-600" />
            <XMarkIcon v-else-if="status === 'error'" data-testid="status-error" class="text-red-600" />
          </span>
        </h2>
        <span v-if="dateLabel" class="text-[13px] font-medium text-slate-600" data-testid="entries-date">{{ dateLabel }}</span>
      </div>
      <div class="flex items-center gap-4 text-[13px] font-semibold">
        <template v-if="!loading">
          <span class="inline-flex items-center gap-1.5 text-slate-700" data-testid="entries-prepared-count">
            <span class="h-2.5 w-2.5 rounded-full border-2 border-slate-500 bg-white" aria-hidden="true" />
            {{ preparedCount }} {{ strings.entryList.preparedCount }}
          </span>
          <span class="inline-flex items-center gap-1.5 text-indigo-700" data-testid="entries-consumed-count">
            <span class="h-2.5 w-2.5 rounded-full bg-indigo-600" aria-hidden="true" />
            {{ consumedCount }} {{ strings.entryList.consumedCount }}
          </span>
          <span v-if="excretedCount > 0" class="inline-flex items-center gap-1.5 text-yellow-700" data-testid="entries-excreted-count">
            <span class="h-2.5 w-2.5 rounded-full bg-yellow-500" aria-hidden="true" />
            {{ excretedCount }} {{ strings.entryList.excretedCount }}
          </span>
          <span v-if="otherCount > 0" class="inline-flex items-center gap-1.5 text-lime-800" data-testid="entries-other-count">
            <span class="h-2.5 w-2.5 rounded-full bg-lime-600" aria-hidden="true" />
            {{ otherCount }} {{ strings.entryList.otherCount }}
          </span>
        </template>
      </div>
    </div>
    <ul data-testid="entry-list">
    <template v-if="loading">
      <li v-for="n in 3" :key="n" data-testid="entry-row-skeleton" class="flex items-center gap-3 border-t border-slate-100 px-4 py-3 first:border-t-0">
        <SkeletonBlock width="2.5rem" height="0.875rem" />
        <div class="flex-1"><SkeletonBlock width="55%" height="0.875rem" /></div>
        <SkeletonBlock width="2.5rem" height="1.25rem" />
      </li>
    </template>
    <li v-else-if="entries.length === 0" data-testid="entries-empty" class="px-4 py-6 text-center text-sm text-slate-600">
      {{ strings.entryList.empty }}
    </li>
    <li
      v-else
      v-for="entry in entries"
      :key="entry.id"
      data-testid="entry-row"
      class="border-t border-slate-100 px-4 py-1.5 first:border-t-0 last:rounded-b-xl"
      :class="entry.role === 'consumed' ? 'bg-indigo-50/60' : 'bg-white'"
    >
      <div v-if="editingId === entry.id" class="flex flex-wrap items-end gap-2" data-testid="edit-row">
        <label v-if="entry.role !== 'excreted'" class="text-xs text-slate-600">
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
        <div class="flex items-center gap-3">
          <span class="w-10 shrink-0 text-[13px] font-semibold tabular-nums text-slate-600" data-testid="entry-time">{{
            localTimeString(new Date(entry.timestamp))
          }}</span>
          <div class="min-w-0 flex-1">
            <div class="text-[15px] font-semibold leading-5 text-slate-900" data-testid="entry-description">
              {{ nameOf(entry) }}
            </div>
            <div
              class="flex items-center gap-1.5 text-xs font-semibold"
              :class="entry.role === 'consumed' ? 'text-indigo-700' : entry.role === 'excreted' ? (entry.type === 'VOMIT' ? 'text-lime-800' : 'text-yellow-700') : 'text-slate-600'"
            >
              <span
                class="h-2 w-2 rounded-full border-2"
                :class="
                  entry.role === 'consumed'
                    ? 'border-indigo-600 bg-indigo-600'
                    : entry.type === 'VOMIT'
                      ? 'border-lime-600 bg-lime-600'
                      : entry.role === 'excreted'
                      ? 'border-yellow-500 bg-yellow-500'
                      : 'border-slate-500 bg-white'
                "
                aria-hidden="true"
              />
              {{ entry.type === 'VOMIT' ? strings.roles.other : roleLabel(entry.role) }}
            </div>
          </div>
          <span
            v-if="entry.role === 'excreted'"
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
            :class="LOOK_CLASSES[TOILET_TYPE_LOOK[entry.type]]"
            data-testid="entry-kind-icon"
          >
            <KindIcon :look="TOILET_TYPE_LOOK[entry.type]" :size="20" />
          </span>
          <div v-else class="shrink-0 text-right" data-testid="entry-amount">
            <span>
              <span class="text-xl font-bold leading-[22px] tabular-nums text-slate-900">{{ amountOf(entry).value }}</span>
              <span class="text-[11px] font-semibold text-slate-600">{{ amountOf(entry).unit }}</span>
            </span>
            <div v-if="amountOf(entry).sub" class="text-[11px] text-slate-500">{{ amountOf(entry).sub }}</div>
          </div>
          <div class="relative -mr-1 shrink-0" data-entry-menu>
            <button
              type="button"
              data-testid="entry-actions-toggle"
              aria-haspopup="menu"
              :aria-expanded="openId === entry.id"
              :aria-label="`${strings.entryList.edit} / ${strings.entryList.delete}`"
              class="flex h-11 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100"
              :class="openId === entry.id ? 'bg-slate-100' : ''"
              @click="toggleActions(entry)"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <circle cx="12" cy="5" r="1.6" />
                <circle cx="12" cy="12" r="1.6" />
                <circle cx="12" cy="19" r="1.6" />
              </svg>
            </button>
            <div
              v-if="openId === entry.id"
              role="menu"
              data-testid="entry-actions"
              class="absolute right-0 top-full z-20 mt-1 w-40 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg"
            >
              <button
                type="button"
                role="menuitem"
                data-testid="edit-button"
                class="flex min-h-11 w-full items-center gap-2 px-3 text-left text-sm font-medium text-slate-800 hover:bg-slate-50"
                @click="startEdit(entry)"
              >
                <PencilSquareIcon />
                {{ strings.entryList.edit }}
              </button>
              <button
                type="button"
                role="menuitem"
                data-testid="delete-button"
                class="flex min-h-11 w-full items-center gap-2 px-3 text-left text-sm font-medium text-red-600 hover:bg-red-50"
                @click="askDelete(entry)"
              >
                <TrashIcon />
                {{ strings.entryList.delete }}
              </button>
            </div>
          </div>
        </div>

        <div
          v-if="confirmingDeleteId === entry.id"
          class="mt-1 flex items-center justify-end gap-1 border-t border-slate-200/70 pt-1"
          data-testid="delete-confirm-row"
        >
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
        </div>
      </template>
    </li>
    </ul>
  </section>
</template>
