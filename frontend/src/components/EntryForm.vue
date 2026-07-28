<script setup lang="ts">
import { ref, computed } from 'vue';

const props = withDefaults(
  defineProps<{
    label: string;
    descriptionMode?: 'free-text' | 'select';
    labelOptions?: string[];
    contextLabel?: string;
    submitLabel?: string;
  }>(),
  {
    descriptionMode: 'free-text',
    labelOptions: () => [],
    contextLabel: '',
    submitLabel: 'Log',
  }
);

const emit = defineEmits<{
  submit: [payload: { description: string; nettoWeightGrams?: number; grossWeightGrams?: number }];
}>();

const description = ref('');
const weighMode = ref<'netto' | 'brutto'>('netto');
const amount = ref('');

const amountFieldLabel = computed(() =>
  weighMode.value === 'netto' ? 'Amount (g)' : 'Gross weight incl. bowl (g)'
);

function handleSubmit() {
  const weight = Number(amount.value);
  if (!description.value || !amount.value || !Number.isFinite(weight) || weight <= 0) {
    return;
  }
  const payload =
    weighMode.value === 'netto'
      ? { description: description.value, nettoWeightGrams: weight }
      : { description: description.value, grossWeightGrams: weight };
  emit('submit', payload);
  description.value = '';
  amount.value = '';
}
</script>

<template>
  <form @submit.prevent="handleSubmit">
    <h3>{{ label }}</h3>
    <p v-if="contextLabel">{{ contextLabel }}</p>
    <label>
      Description
      <input
        v-if="descriptionMode === 'free-text'"
        data-testid="description-input"
        v-model="description"
        type="text"
      />
      <select v-else data-testid="description-input" v-model="description">
        <option value="" disabled>Select a label</option>
        <option v-for="option in labelOptions" :key="option" :value="option">{{ option }}</option>
      </select>
    </label>
    <label>
      Weighing mode
      <select data-testid="weigh-mode-select" v-model="weighMode">
        <option value="netto">Netto (direct amount)</option>
        <option value="brutto">Brutto (bowl + food)</option>
      </select>
    </label>
    <label>
      {{ amountFieldLabel }}
      <input data-testid="amount-input" v-model="amount" type="number" min="0" step="any" />
    </label>
    <button type="submit">{{ submitLabel }}</button>
  </form>
</template>
