<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { strings } from '../strings';
import { localDateString, localTimeString, combineLocalDateAndTime, type EntryType } from '../api/client';
import { SNACK_CATALOG, kcalPerPieceFor } from '../snackCatalog';
import CheckIcon from './icons/CheckIcon.vue';
import XMarkIcon from './icons/XMarkIcon.vue';

export type SubmitStatus = 'idle' | 'pending' | 'success' | 'error';

const props = withDefaults(
  defineProps<{
    role: 'prepared' | 'consumed';
    labelOptionsByType?: Partial<Record<EntryType, string[]>>;
    contextHintByType?: Partial<Record<EntryType, string>>;
    status?: SubmitStatus;
  }>(),
  {
    labelOptionsByType: () => ({ FOOD: [], DRINK: [] }),
    contextHintByType: () => ({ FOOD: '', DRINK: '' }),
    status: 'idle',
  }
);

const emit = defineEmits<{
  submit: [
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

const type = ref<EntryType>('FOOD');
const description = ref('');
const isGross = ref(true);
const amount = ref('');
const pieceCount = ref('');
const time = ref(localTimeString());

const isSnack = computed(() => type.value === 'SNACK');
const descriptionMode = computed(() => {
  if (isSnack.value) return 'snack';
  return props.role === 'consumed' ? 'select' : 'free-text';
});
const currentLabelOptions = computed(() => props.labelOptionsByType[type.value] ?? []);
const currentHint = computed(() => props.contextHintByType[type.value]);
const amountFieldLabel = computed(() => (isGross.value ? strings.form.grossWeight : strings.form.amount));
const heading = computed(() => (props.role === 'prepared' ? strings.form.logPrepared : strings.form.logConsumed));
const kcalPreview = computed(() => kcalPerPieceFor(description.value) * (Number(pieceCount.value) || 0));

watch(type, () => {
  if (descriptionMode.value === 'select' && !currentLabelOptions.value.includes(description.value)) {
    description.value = '';
  }
  if (isSnack.value && !SNACK_CATALOG.some((s) => s.description === description.value)) {
    description.value = '';
  }
});

function handleSubmit() {
  if (!description.value || !time.value) {
    return;
  }
  const timestamp = combineLocalDateAndTime(localDateString(), time.value);

  if (isSnack.value) {
    const pieces = Number(pieceCount.value);
    if (!pieceCount.value || !Number.isFinite(pieces) || pieces <= 0) {
      return;
    }
    emit('submit', { type: type.value, description: description.value, timestamp, pieceCount: pieces });
    description.value = '';
    pieceCount.value = '';
    time.value = localTimeString();
    return;
  }

  const weight = Number(amount.value);
  if (!amount.value || !Number.isFinite(weight) || weight <= 0) {
    return;
  }
  const payload = isGross.value
    ? { type: type.value, description: description.value, timestamp, grossWeightGrams: weight }
    : { type: type.value, description: description.value, timestamp, nettoWeightGrams: weight };
  emit('submit', payload);
  description.value = '';
  amount.value = '';
  time.value = localTimeString();
}
</script>

<template>
  <form class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm" @submit.prevent="handleSubmit">
    <div class="mb-3 flex items-center justify-between">
      <h3 class="text-sm font-semibold text-slate-900">{{ heading }}</h3>
      <span v-if="status === 'pending'" data-testid="status-spinner" class="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-600"></span>
      <CheckIcon v-else-if="status === 'success'" data-testid="status-success" class="text-green-600" />
      <XMarkIcon v-else-if="status === 'error'" data-testid="status-error" class="text-red-600" />
    </div>

    <label class="mb-3 block text-xs text-slate-600">
      {{ strings.form.type }}
      <select
        v-model="type"
        data-testid="type-select"
        class="mt-1 block w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm text-slate-900"
      >
        <option value="FOOD">{{ strings.form.typeFood }}</option>
        <option value="DRINK">{{ strings.form.typeDrink }}</option>
        <option v-if="role === 'consumed'" value="SNACK">{{ strings.form.typeSnack }}</option>
      </select>
    </label>

    <label class="mb-1 block text-xs text-slate-600">
      {{ strings.form.description }}
      <input
        v-if="descriptionMode === 'free-text'"
        data-testid="description-input"
        v-model="description"
        type="text"
        class="mt-1 block w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm text-slate-900"
      />
      <select
        v-else-if="descriptionMode === 'snack'"
        data-testid="description-input"
        v-model="description"
        class="mt-1 block w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm text-slate-900"
      >
        <option value="" disabled>{{ strings.form.selectSnack }}</option>
        <option v-for="snack in SNACK_CATALOG" :key="snack.description" :value="snack.description">
          {{ snack.description }}
        </option>
      </select>
      <select
        v-else
        data-testid="description-input"
        v-model="description"
        class="mt-1 block w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm text-slate-900"
      >
        <option value="" disabled>{{ strings.form.selectLabel }}</option>
        <option v-for="option in currentLabelOptions" :key="option" :value="option">{{ option }}</option>
      </select>
    </label>
    <p v-if="descriptionMode === 'select' && currentHint" class="mb-3 text-xs text-slate-500">{{ currentHint }}</p>
    <div v-else class="mb-3"></div>

    <label v-if="!isSnack" class="mb-3 flex items-center gap-2 text-sm text-slate-700">
      <input
        type="checkbox"
        v-model="isGross"
        data-testid="gross-checkbox"
        class="h-4 w-4 rounded border-slate-300"
      />
      {{ strings.form.bowlAndContent }}
    </label>

    <label class="mb-3 block text-xs text-slate-600">
      {{ strings.form.time }}
      <input
        data-testid="time-input"
        v-model="time"
        type="time"
        class="mt-1 block w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm text-slate-900"
      />
    </label>

    <template v-if="isSnack">
      <label class="mb-1 block text-xs text-slate-600">
        {{ strings.form.pieceCount }}
        <input
          data-testid="piece-count-input"
          v-model="pieceCount"
          type="number"
          min="0"
          step="any"
          class="mt-1 block w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm text-slate-900"
        />
      </label>
      <p data-testid="kcal-preview" class="mb-3 text-xs text-slate-500">
        {{ kcalPreview }} {{ strings.units.kcal }}
      </p>
    </template>

    <label v-else class="mb-3 block text-xs text-slate-600">
      {{ amountFieldLabel }}
      <input
        data-testid="amount-input"
        v-model="amount"
        type="number"
        min="0"
        step="any"
        class="mt-1 block w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm text-slate-900"
      />
    </label>

    <button
      type="submit"
      data-testid="submit-button"
      class="w-full rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
    >
      {{ heading }}
    </button>
  </form>
</template>
