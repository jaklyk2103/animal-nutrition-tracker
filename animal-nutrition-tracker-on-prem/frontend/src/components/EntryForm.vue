<script setup lang="ts">
import { computed, ref } from 'vue';
import { strings } from '../strings';
import { localDateString, localTimeString, combineLocalDateAndTime, type EntryType, type Role } from '../api/client';
import { SNACK_CATALOG, kcalPerPieceFor } from '../snackCatalog';
import { LOOK_CLASSES, TOILET_ROLE, TOILET_TYPE, type KindId } from '../entryKinds';
import KindIcon from './icons/KindIcon.vue';
import CheckIcon from './icons/CheckIcon.vue';
import XMarkIcon from './icons/XMarkIcon.vue';
import TimeSheet from './TimeSheet.vue';

export type SubmitStatus = 'idle' | 'pending' | 'success' | 'error';

export interface SubmitPayload {
  type: EntryType;
  description: string;
  timestamp: string;
  nettoWeightGrams?: number;
  grossWeightGrams?: number;
  pieceCount?: number;
}

export interface EarlierToiletEntry {
  id: string;
  type: string;
  timestamp: string;
}

const props = withDefaults(
  defineProps<{
    kind: KindId;
    labelOptionsByType?: Partial<Record<EntryType, string[]>>;
    contextHintByType?: Partial<Record<EntryType, string>>;
    status?: SubmitStatus;
    earlierToilet?: EarlierToiletEntry[];
  }>(),
  {
    labelOptionsByType: () => ({ FOOD: [], DRINK: [] }),
    contextHintByType: () => ({ FOOD: '', DRINK: '' }),
    status: 'idle',
    earlierToilet: () => [],
  }
);

const emit = defineEmits<{ submit: [role: Role, payload: SubmitPayload] }>();

const isToilet = computed(() => props.kind === 'pee' || props.kind === 'poop');
const isSnack = computed(() => props.kind === 'snack');
const isPrepared = computed(() => props.kind === 'prepared-food' || props.kind === 'prepared-drink');
const hasWeight = computed(() => !isToilet.value && !isSnack.value);

// What was chosen. Preparing has a fixed type and a free-text label; eating picks one of the recent labels.
const typedLabel = ref('');
const picked = ref<{ type: EntryType; description: string } | null>(null);
const amount = ref('');
const isGross = ref(true);

const preparedType = computed<EntryType>(() => (props.kind === 'prepared-drink' ? 'DRINK' : 'FOOD'));
const items = computed<Array<{ type: EntryType; description: string }>>(() => {
  if (isSnack.value) return SNACK_CATALOG.map((s) => ({ type: 'SNACK', description: s.description }));
  if (isPrepared.value) {
    return (props.labelOptionsByType[preparedType.value] ?? []).map((description) => ({ type: preparedType.value, description }));
  }
  return (['FOOD', 'DRINK'] as const).flatMap((type) =>
    (props.labelOptionsByType[type] ?? []).map((description) => ({ type, description }))
  );
});
const hints = computed(() =>
  props.kind === 'ate'
    ? (['FOOD', 'DRINK'] as const).map((t) => props.contextHintByType[t]).filter(Boolean)
    : []
);

const chosen = computed<{ type: EntryType; description: string } | null>(() => {
  if (isPrepared.value) {
    const description = typedLabel.value.trim();
    return description ? { type: preparedType.value, description } : null;
  }
  return picked.value;
});

function isChosen(item: { type: EntryType; description: string }): boolean {
  return chosen.value?.type === item.type && chosen.value.description === item.description;
}
function choose(item: { type: EntryType; description: string }) {
  if (isPrepared.value) typedLabel.value = item.description;
  else picked.value = item;
}

const amountNumber = computed(() => Number(amount.value));
const amountValid = computed(() => amount.value !== '' && Number.isFinite(amountNumber.value) && amountNumber.value > 0);
const canSubmit = computed(() => {
  if (props.status === 'pending') return false;
  if (isToilet.value) return true;
  return chosen.value !== null && amountValid.value;
});

const step = computed(() => (isSnack.value ? 0.25 : 1));
function bump(direction: 1 | -1) {
  const next = Math.max(0, (Number(amount.value) || 0) + direction * step.value);
  amount.value = String(Math.round(next * 100) / 100);
}

const amountUnit = computed(() => (isSnack.value ? strings.units.pieces : strings.units.grams));
const kcalPreview = computed(() => kcalPerPieceFor(picked.value?.description ?? '') * (amountNumber.value || 0));

// The time chip shows when the form was opened until the user sets one; untouched, the entry gets the moment of saving.
const time = ref(localTimeString());
const timeTouched = ref(false);
const timeSheetOpen = ref(false);
function setTime(value: string) {
  time.value = value;
  timeTouched.value = true;
}

function handleSubmit() {
  if (!canSubmit.value) return;
  const timestamp = combineLocalDateAndTime(localDateString(), timeTouched.value ? time.value : localTimeString());
  if (isToilet.value) {
    emit('submit', TOILET_ROLE, { type: TOILET_TYPE[props.kind as 'pee' | 'poop'], description: '', timestamp });
    return;
  }
  const { type, description } = chosen.value!;
  const base = { type, description, timestamp };
  const role: Role = isPrepared.value ? 'prepared' : 'consumed';
  if (isSnack.value) {
    emit('submit', role, { ...base, pieceCount: amountNumber.value });
  } else {
    emit('submit', role, isGross.value ? { ...base, grossWeightGrams: amountNumber.value } : { ...base, nettoWeightGrams: amountNumber.value });
  }
}

function timeOf(timestamp: string): string {
  return localTimeString(new Date(timestamp));
}
</script>

<template>
  <form class="flex min-h-[60vh] flex-col" @submit.prevent="handleSubmit">
    <div class="flex-1 space-y-6 pb-4">
      <div v-if="isToilet" class="flex justify-center pt-2">
        <span
          class="flex h-24 w-24 items-center justify-center rounded-[28px]"
          :class="LOOK_CLASSES[kind === 'pee' ? 'pee' : 'poop']"
          data-testid="toilet-icon"
        >
          <KindIcon :look="kind === 'pee' ? 'pee' : 'poop'" :size="48" />
        </span>
      </div>

      <template v-else>
        <div>
          <div class="mb-2 text-[13px] font-semibold text-slate-600">{{ strings.composer.what }}</div>
          <input
            v-if="isPrepared"
            v-model="typedLabel"
            data-testid="description-input"
            type="text"
            class="mb-3 block min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900"
          />
          <div class="flex flex-wrap gap-2" data-testid="item-chips">
            <button
              v-for="item in items"
              :key="`${item.type}:${item.description}`"
              type="button"
              data-testid="item-chip"
              :aria-pressed="isChosen(item)"
              class="min-h-11 rounded-full border px-4 text-sm font-semibold"
              :class="isChosen(item) ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-300 bg-white text-slate-700'"
              @click="choose(item)"
            >
              {{ item.description }}
            </button>
          </div>
          <p v-for="hint in hints" :key="hint" class="mt-2 text-[13px] text-slate-600" data-testid="context-hint">{{ hint }}</p>
        </div>

        <div>
          <div class="mb-2 text-[13px] font-semibold text-slate-600">{{ strings.composer.howMuch }}</div>
          <div class="flex items-center justify-center gap-4">
            <button
              type="button"
              data-testid="amount-decrease"
              :aria-label="strings.composer.decrease"
              class="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-700"
              @click="bump(-1)"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14" /></svg>
            </button>
            <div class="flex min-w-0 items-baseline justify-center gap-1">
              <input
                v-model="amount"
                :data-testid="isSnack ? 'piece-count-input' : 'amount-input'"
                type="number"
                inputmode="decimal"
                min="0"
                step="any"
                placeholder="0"
                :aria-label="isSnack ? strings.form.pieceCount : isGross ? strings.form.grossWeight : strings.form.amount"
                class="w-28 min-w-0 border-0 bg-transparent p-0 text-center text-5xl font-bold tabular-nums text-slate-900 placeholder:text-slate-300 focus:outline-none"
              />
              <span class="text-lg font-semibold text-slate-600">{{ amountUnit }}</span>
            </div>
            <button
              type="button"
              data-testid="amount-increase"
              :aria-label="strings.composer.increase"
              class="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-white"
              @click="bump(1)"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
            </button>
          </div>
          <p v-if="isSnack" data-testid="kcal-preview" class="mt-2 text-center text-[13px] text-slate-600">
            {{ kcalPreview }} {{ strings.units.kcal }}
          </p>
        </div>

        <label v-if="hasWeight" class="flex min-h-11 items-center gap-3 text-sm font-medium text-slate-700">
          <input v-model="isGross" data-testid="gross-checkbox" type="checkbox" class="h-5 w-5 rounded border-slate-300" />
          {{ strings.form.bowlAndContent }}
        </label>
      </template>

      <div v-if="isToilet && earlierToilet.length > 0">
        <div class="mb-2 text-[13px] font-semibold text-slate-600">{{ strings.composer.earlierToday }}</div>
        <ul class="overflow-hidden rounded-xl border border-slate-200" data-testid="earlier-toilet">
          <li
            v-for="entry in earlierToilet"
            :key="entry.id"
            class="flex min-h-11 items-center gap-3 border-t border-slate-100 px-3 first:border-t-0"
          >
            <span class="flex h-7 w-7 items-center justify-center rounded-lg" :class="LOOK_CLASSES[entry.type === 'PEE' ? 'pee' : 'poop']">
              <KindIcon :look="entry.type === 'PEE' ? 'pee' : 'poop'" :size="16" />
            </span>
            <span class="flex-1 text-sm font-semibold text-slate-900">
              {{ entry.type === 'PEE' ? strings.form.typePee : strings.form.typePoop }}
            </span>
            <span class="text-[13px] tabular-nums text-slate-600">{{ timeOf(entry.timestamp) }}</span>
          </li>
        </ul>
      </div>
    </div>

    <div class="sticky bottom-0 -mx-4 flex items-center gap-3 border-t border-slate-200 bg-white px-4 pt-3">
      <button
        type="button"
        data-testid="time-chip"
        :aria-label="strings.composer.time"
        class="inline-flex min-h-[54px] items-center gap-2 rounded-2xl border border-slate-300 bg-white px-4 text-[15px] font-semibold tabular-nums text-slate-900"
        @click="timeSheetOpen = true"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#475569" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" />
        </svg>
        {{ time }}
      </button>
      <button
        type="submit"
        data-testid="submit-button"
        :disabled="!canSubmit"
        class="flex min-h-[54px] flex-1 items-center justify-center gap-2 rounded-2xl bg-indigo-600 text-base font-bold text-white disabled:opacity-50"
      >
        <span v-if="status === 'pending'" data-testid="status-spinner" class="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white"></span>
        <CheckIcon v-else-if="status === 'success'" data-testid="status-success" />
        <XMarkIcon v-else-if="status === 'error'" data-testid="status-error" />
        {{ strings.composer.log[kind] }}
      </button>
    </div>
  </form>
  <!-- Outside the form so that Enter in the time field does not submit the entry. -->
  <TimeSheet v-if="timeSheetOpen" :model-value="time" @update:model-value="setTime" @close="timeSheetOpen = false" />
</template>
