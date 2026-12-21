<script setup lang="ts">
import { ref } from 'vue';
import { strings } from '../strings';
import BottomSheet from './BottomSheet.vue';

const STEP_MINUTES = 1;

const props = defineProps<{ modelValue: string }>();
const emit = defineEmits<{ 'update:modelValue': [time: string]; close: [] }>();

const draft = ref(props.modelValue);

function shift(minutes: number) {
  const [h, m] = (draft.value || props.modelValue).split(':').map(Number);
  const total = Math.min(23 * 60 + 59, Math.max(0, h * 60 + m + minutes));
  draft.value = `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function confirm() {
  if (!draft.value) return;
  emit('update:modelValue', draft.value);
  emit('close');
}
</script>

<template>
  <BottomSheet :title="strings.composer.time" @close="emit('close')">
    <div class="space-y-5 pb-2">
      <div class="flex items-center justify-center gap-4">
        <button
          type="button"
          data-testid="time-earlier"
          :aria-label="strings.composer.earlier"
          class="flex h-14 w-14 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-700"
          @click="shift(-STEP_MINUTES)"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14" /></svg>
        </button>
        <input
          v-model="draft"
          data-testid="time-input"
          type="time"
          required
          class="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-2 py-1 text-center text-2xl font-bold tabular-nums text-slate-900"
        />
        <button
          type="button"
          data-testid="time-later"
          :aria-label="strings.composer.later"
          class="flex h-14 w-14 items-center justify-center rounded-full bg-indigo-600 text-white"
          @click="shift(STEP_MINUTES)"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        </button>
      </div>
      <button
        type="button"
        data-testid="time-confirm"
        :disabled="!draft"
        class="min-h-[54px] w-full rounded-2xl bg-indigo-600 text-base font-bold text-white disabled:opacity-50"
        @click="confirm"
      >
        {{ strings.composer.setTime }} {{ draft }}
      </button>
    </div>
  </BottomSheet>
</template>
