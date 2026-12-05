<script setup lang="ts">
import { computed, ref } from 'vue';
import { strings } from '../strings';
import { MIX_PARTS, mixFoodGrams, type MixPart } from '../foodTypes';

/**
 * The fields of a prepared mix: which parts are in the bowl, how much of each, and optionally the
 * total weight with the bowl. Rows are kept compact so that all three parts and the total fit on a small phone.
 */
const present = defineModel<Record<MixPart, boolean>>('present', { required: true });
const amounts = defineModel<Record<MixPart, string>>('amounts', { required: true });
const weighed = defineModel<boolean>('weighed', { required: true });
const total = defineModel<string>('total', { required: true });

const root = ref<HTMLElement | null>(null);

const DOT_CLASSES: Record<MixPart, string> = {
  dry: 'bg-amber-600',
  wet: 'bg-rose-600',
  water: 'bg-sky-600',
};

const visibleParts = computed(() => MIX_PARTS.filter((part) => present.value[part]));
const foodGrams = computed(() => mixFoodGrams(present.value, amounts.value));
const totalNumber = computed(() => Number(total.value));
const totalEntered = computed(() => total.value !== '' && Number.isFinite(totalNumber.value) && totalNumber.value > 0);
const totalTooLow = computed(() => totalEntered.value && totalNumber.value < foodGrams.value);
const bowlGrams = computed(() => Math.round((totalNumber.value - foodGrams.value) * 100) / 100);

function togglePart(part: MixPart) {
  present.value = { ...present.value, [part]: !present.value[part] };
}

function setAmount(part: MixPart, value: string) {
  amounts.value = { ...amounts.value, [part]: value };
}

function bumpPart(part: MixPart, direction: 1 | -1) {
  setAmount(part, String(Math.max(0, (Number(amounts.value[part]) || 0) + direction)));
}

function bumpTotal(direction: 1 | -1) {
  total.value = String(Math.max(0, (Number(total.value) || 0) + direction));
}

/** Enter moves to the next number instead of submitting half a form. */
function focusNext(event: KeyboardEvent) {
  const fields = Array.from(root.value?.querySelectorAll<HTMLInputElement>('input[data-mix-field]') ?? []);
  const next = fields[fields.indexOf(event.target as HTMLInputElement) + 1];
  if (next) next.focus();
  else (event.target as HTMLInputElement).blur();
}

function reveal(event: FocusEvent) {
  (event.target as HTMLElement).scrollIntoView?.({ block: 'center' });
}
</script>

<template>
  <div ref="root" class="space-y-3" data-testid="mix-fields">
    <div>
      <div class="mb-1.5 text-xs font-semibold text-slate-600">{{ strings.composer.mixParts.heading }}</div>
      <div class="grid grid-cols-3 gap-1.5">
        <button
          v-for="part in MIX_PARTS"
          :key="part"
          type="button"
          :data-testid="`mix-part-toggle-${part}`"
          :aria-pressed="present[part]"
          class="flex min-h-9 items-center justify-center gap-1.5 rounded-[10px] border text-[13px] font-semibold"
          :class="present[part] ? 'border-indigo-600 bg-indigo-50 text-slate-900' : 'border-slate-300 bg-white text-slate-600'"
          @click="togglePart(part)"
        >
          <span class="h-2 w-2 rounded-full" :class="DOT_CLASSES[part]" aria-hidden="true" />
          {{ strings.composer.mixParts[part] }}
        </button>
      </div>
    </div>

    <div class="space-y-2">
      <div
        v-for="part in visibleParts"
        :key="part"
        :data-testid="`mix-part-${part}`"
        class="flex h-14 items-center gap-2 rounded-[14px] border border-slate-300 bg-white pl-3 pr-2"
      >
        <span class="h-2.5 w-2.5 shrink-0 rounded-full" :class="DOT_CLASSES[part]" aria-hidden="true" />
        <span class="min-w-0 flex-1 text-sm font-bold text-slate-900">{{ strings.composer.mixParts[part] }}</span>
        <button
          type="button"
          :data-testid="`mix-decrease-${part}`"
          :aria-label="`${strings.composer.decrease} ${strings.composer.mixParts[part]}`"
          class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-700"
          @click="bumpPart(part, -1)"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14" /></svg>
        </button>
        <input
          :value="amounts[part]"
          :data-testid="`mix-amount-${part}`"
          data-mix-field
          type="number"
          inputmode="decimal"
          enterkeyhint="next"
          min="0"
          step="any"
          placeholder="0"
          :aria-label="`${strings.composer.mixParts[part]} (${strings.units.grams})`"
          class="w-14 min-w-0 border-0 bg-transparent p-0 text-center text-[19px] font-bold tabular-nums text-slate-900 placeholder:text-slate-300 focus:outline-none"
          @input="setAmount(part, ($event.target as HTMLInputElement).value)"
          @keydown.enter.prevent="focusNext"
          @focus="reveal"
        />
        <span class="-ml-1.5 text-[11px] font-semibold text-slate-600">{{ strings.units.grams }}</span>
        <button
          type="button"
          :data-testid="`mix-increase-${part}`"
          :aria-label="`${strings.composer.increase} ${strings.composer.mixParts[part]}`"
          class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-white"
          @click="bumpPart(part, 1)"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        </button>
      </div>
    </div>

    <div
      data-testid="mix-bowl"
      class="rounded-[14px] border px-3 pb-2.5 pt-1"
      :class="totalTooLow ? 'border-red-600 bg-red-50' : weighed ? 'border-slate-200 bg-slate-50' : 'border-slate-200 bg-white'"
    >
      <div class="flex items-center justify-between gap-3">
        <label class="flex min-h-10 items-center gap-2.5 text-sm font-semibold text-slate-900">
          <input v-model="weighed" data-testid="gross-checkbox" type="checkbox" class="h-5 w-5 rounded border-slate-300" />
          {{ strings.composer.weighedWithBowl }}
        </label>
        <span class="text-xs tabular-nums text-slate-600" data-testid="mix-food-total">
          {{ strings.composer.foodTotal }} {{ foodGrams }}{{ strings.units.grams }}
        </span>
      </div>
      <template v-if="weighed">
        <div class="mt-1 flex items-center gap-2">
          <button
            type="button"
            data-testid="mix-total-decrease"
            :aria-label="strings.composer.decrease"
            class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-700"
            @click="bumpTotal(-1)"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14" /></svg>
          </button>
          <div class="flex h-11 min-w-0 flex-1 items-baseline justify-center gap-1 rounded-[10px] border border-slate-300 bg-white">
            <input
              v-model="total"
              data-testid="gross-total-input"
              data-mix-field
              type="number"
              inputmode="decimal"
              enterkeyhint="done"
              min="0"
              step="any"
              placeholder="0"
              :aria-label="strings.composer.totalWithBowl"
              class="my-auto w-24 min-w-0 border-0 bg-transparent p-0 text-center text-2xl font-bold tabular-nums text-slate-900 placeholder:text-slate-300 focus:outline-none"
              @keydown.enter.prevent="focusNext"
              @focus="reveal"
            />
            <span class="my-auto text-sm font-semibold text-slate-600">{{ strings.units.grams }}</span>
          </div>
          <button
            type="button"
            data-testid="mix-total-increase"
            :aria-label="strings.composer.increase"
            class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-white"
            @click="bumpTotal(1)"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          </button>
        </div>
        <p v-if="totalTooLow" class="mt-1.5 text-xs font-semibold text-red-700" data-testid="mix-total-error">
          {{ strings.composer.totalTooLow }} ({{ foodGrams }}{{ strings.units.grams }}). {{ strings.composer.checkWeight }}
        </p>
        <p v-else-if="totalEntered && foodGrams > 0" class="mt-1.5 text-xs tabular-nums text-slate-600" data-testid="mix-bowl-alone">
          {{ strings.composer.scaleReading }} {{ strings.composer.bowlAlone }}: <b class="text-slate-900">{{ bowlGrams }}{{ strings.units.grams }}</b>
        </p>
        <p v-else class="mt-1.5 text-xs text-slate-600">{{ strings.composer.bowlHint }}</p>
      </template>
    </div>
  </div>
</template>
