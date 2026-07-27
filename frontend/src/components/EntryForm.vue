<script setup lang="ts">
import { ref } from 'vue';

const props = withDefaults(
  defineProps<{
    label: string;
    withDescription?: boolean;
    contextLabel?: string;
    submitLabel?: string;
  }>(),
  {
    withDescription: false,
    contextLabel: '',
    submitLabel: 'Log',
  }
);

const emit = defineEmits<{
  submit: [payload: { description?: string; amountGrams: number }];
}>();

const description = ref('');
const amount = ref('');

function handleSubmit() {
  const amountGrams = Number(amount.value);
  if (!amount.value || !Number.isFinite(amountGrams) || amountGrams <= 0) {
    return;
  }
  const payload = props.withDescription
    ? { description: description.value, amountGrams }
    : { amountGrams };
  emit('submit', payload);
  description.value = '';
  amount.value = '';
}
</script>

<template>
  <form @submit.prevent="handleSubmit">
    <h3>{{ label }}</h3>
    <p v-if="!withDescription && contextLabel">{{ contextLabel }}</p>
    <label v-if="withDescription">
      Description
      <input data-testid="description-input" v-model="description" type="text" />
    </label>
    <label>
      Amount (g)
      <input data-testid="amount-input" v-model="amount" type="number" min="0" step="any" />
    </label>
    <button type="submit">{{ submitLabel }}</button>
  </form>
</template>
