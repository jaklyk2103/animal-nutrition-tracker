<script setup lang="ts">
import { computed, ref } from 'vue';
import { strings } from '../strings';
import { localDateString, localTimeString, combineLocalDateAndTime, type EntryType, type Role } from '../api/client';
import { SNACK_CATALOG, kcalPerPieceFor } from '../snackCatalog';
import { LOOK_CLASSES, TOILET_ROLE, TOILET_TYPE, TOILET_TYPE_LOOK, isToiletKind, type KindId } from '../entryKinds';
import { MIX_PARTS, describeFood, foodDescription, mixFoodGrams, type FoodType, type MixPart } from '../foodTypes';
import KindIcon from './icons/KindIcon.vue';
import MixFoodFields from './MixFoodFields.vue';
import TimeSheet from './TimeSheet.vue';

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
    /** What prepared food is being logged; the prepared-food form is built around it. */
    foodType?: FoodType;
    labelOptionsByType?: Partial<Record<EntryType, string[]>>;
    contextHintByType?: Partial<Record<EntryType, string>>;
    earlierToilet?: EarlierToiletEntry[];
    /** The local day (YYYY-MM-DD) the entry is for; when set, it is saved on that day at the time shown. */
    date?: string;
    /** The number the mix being prepared gets within its day. */
    mixNumber?: number;
  }>(),
  {
    labelOptionsByType: () => ({ FOOD: [], DRINK: [] }),
    contextHintByType: () => ({ FOOD: '', DRINK: '' }),
    earlierToilet: () => [],
    date: undefined,
    mixNumber: undefined,
  }
);

const emit = defineEmits<{ submit: [role: Role, payload: SubmitPayload] }>();

const isToilet = computed(() => isToiletKind(props.kind));
const isSnack = computed(() => props.kind === 'snack');
const isPreparedFood = computed(() => props.kind === 'prepared-food');
const isPrepared = computed(() => isPreparedFood.value || props.kind === 'prepared-drink');
const currentFoodType = computed<FoodType>(() => props.foodType ?? 'dry');
const isMix = computed(() => isPreparedFood.value && currentFoodType.value === 'mix');
const hasWeight = computed(() => !isToilet.value && !isSnack.value);

// What was chosen. Prepared drink has a fixed type and a free-text label, prepared food gets its label from the
// food type and the mix parts; eating and snacks pick from chips.
const typedLabel = ref('');
const picked = ref<{ type: EntryType; description: string } | null>(null);
const amount = ref('');
const isGross = ref(true);

// A mix: which parts are in the bowl, how much of each, and the optional weight with the bowl.
const mixPresent = ref<Record<MixPart, boolean>>({ dry: false, wet: true, water: true });
const mixAmounts = ref<Record<MixPart, string>>({ dry: '', wet: '', water: '' });
const mixWeighed = ref(true);
const mixTotal = ref('');
const mixFood = computed(() => mixFoodGrams(mixPresent.value, mixAmounts.value));
const mixParts = computed(() =>
  Object.fromEntries(
    MIX_PARTS.map((part) => [part, mixPresent.value[part] ? Number(mixAmounts.value[part]) || 0 : 0])
  ) as Record<MixPart, number>
);

const preparedType = computed<EntryType>(() => (props.kind === 'prepared-drink' ? 'DRINK' : 'FOOD'));
const items = computed<Array<{ type: EntryType; description: string }>>(() => {
  if (isSnack.value) return SNACK_CATALOG.map((s) => ({ type: 'SNACK', description: s.description }));
  if (isPrepared.value) return [];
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
  if (isPreparedFood.value) {
    if (!isMix.value) return { type: 'FOOD', description: foodDescription(currentFoodType.value) };
    return Math.round(mixFood.value) > 0 ? { type: 'FOOD', description: foodDescription('mix', mixParts.value, props.mixNumber) } : null;
  }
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
  picked.value = item;
}

const amountNumber = computed(() => Number(amount.value));
const amountValid = computed(() => amount.value !== '' && Number.isFinite(amountNumber.value) && amountNumber.value > 0);
const mixTotalNumber = computed(() => Number(mixTotal.value));
const mixValid = computed(() => {
  if (chosen.value === null) return false;
  if (!mixWeighed.value) return true;
  return mixTotal.value !== '' && Number.isFinite(mixTotalNumber.value) && mixTotalNumber.value >= mixFood.value;
});
const canSubmit = computed(() => {
  if (isToilet.value) return true;
  if (isMix.value) return mixValid.value;
  return chosen.value !== null && amountValid.value;
});

const step = computed(() => (isSnack.value ? 0.25 : 1));
function bump(direction: 1 | -1) {
  const next = Math.max(0, (Number(amount.value) || 0) + direction * step.value);
  amount.value = String(Math.round(next * 100) / 100);
}

const amountLabel = computed(() => (isGross.value ? strings.composer.totalWithBowl : strings.composer.foodWeight));
const submitLabel = computed(() => (isPreparedFood.value ? strings.composer.logFood[currentFoodType.value] : strings.composer.log[props.kind]));
const amountUnit = computed(() => (isSnack.value ? strings.units.pieces : strings.units.grams));
const kcalPreview = computed(() => kcalPerPieceFor(picked.value?.description ?? '') * (amountNumber.value || 0));

// The time chip shows when the form was opened until the user sets one; untouched, the entry gets the moment of saving.
// For another day (props.date) the time shown is always the one used.
const time = ref(localTimeString());
const timeTouched = ref(false);
const timeSheetOpen = ref(false);
function setTime(value: string) {
  time.value = value;
  timeTouched.value = true;
}

function handleSubmit() {
  if (!canSubmit.value) return;
  const timestamp = props.date
    ? combineLocalDateAndTime(props.date, time.value)
    : combineLocalDateAndTime(localDateString(), timeTouched.value ? time.value : localTimeString());
  if (isToilet.value) {
    emit('submit', TOILET_ROLE, { type: TOILET_TYPE[props.kind as 'pee' | 'poop' | 'vomit'], description: '', timestamp });
    return;
  }
  const { type, description } = chosen.value!;
  const base = { type, description, timestamp };
  const role: Role = isPrepared.value ? 'prepared' : 'consumed';
  if (isMix.value) {
    emit('submit', role, mixWeighed.value ? { ...base, grossWeightGrams: mixTotalNumber.value } : { ...base, nettoWeightGrams: mixFood.value });
  } else if (isSnack.value) {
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
          :class="LOOK_CLASSES[kind as 'pee' | 'poop' | 'vomit']"
          data-testid="toilet-icon"
        >
          <KindIcon :look="kind as 'pee' | 'poop' | 'vomit'" :size="48" />
        </span>
      </div>

      <template v-else>
        <MixFoodFields
          v-if="isMix"
          v-model:present="mixPresent"
          v-model:amounts="mixAmounts"
          v-model:weighed="mixWeighed"
          v-model:total="mixTotal"
        />

        <div v-if="!isPreparedFood">
          <div class="mb-2 text-[13px] font-semibold text-slate-600">{{ strings.composer.what }}</div>
          <input
            v-if="isPrepared"
            v-model="typedLabel"
            data-testid="description-input"
            type="text"
            class="mb-3 block min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900"
          />
          <div v-if="!isPrepared" class="flex flex-wrap gap-2" data-testid="item-chips">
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
              {{ item.type === 'FOOD' ? describeFood(item.description) : item.description }}
            </button>
          </div>
          <p v-for="hint in hints" :key="hint" class="mt-2 text-[13px] text-slate-600" data-testid="context-hint">{{ hint }}</p>
        </div>

        <div v-if="!isMix">
          <div class="mb-2 text-[13px] font-semibold text-slate-600">{{ isPreparedFood ? amountLabel : strings.composer.howMuch }}</div>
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
                class="w-32 min-w-0 border-0 bg-transparent p-0 text-center text-3xl font-bold tabular-nums text-slate-900 placeholder:text-slate-300 focus:outline-none"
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

        <label v-if="hasWeight && !isMix" class="flex min-h-11 items-center gap-3 text-sm font-medium text-slate-700">
          <input v-model="isGross" data-testid="gross-checkbox" type="checkbox" class="h-5 w-5 rounded border-slate-300" />
          {{ isPreparedFood ? strings.composer.weighedWithBowl : strings.form.bowlAndContent }}
        </label>
        <p v-if="isPreparedFood && !isMix" class="-mt-3 text-xs text-slate-600" data-testid="bowl-hint">
          {{ isGross ? strings.composer.bowlHint : strings.composer.foodOnlyHint }}
        </p>
      </template>

      <div v-if="isToilet && earlierToilet.length > 0">
        <div class="mb-2 text-[13px] font-semibold text-slate-600">{{ strings.composer.earlierToday }}</div>
        <ul class="overflow-hidden rounded-xl border border-slate-200" data-testid="earlier-toilet">
          <li
            v-for="entry in earlierToilet"
            :key="entry.id"
            class="flex min-h-11 items-center gap-3 border-t border-slate-100 px-3 first:border-t-0"
          >
            <span class="flex h-7 w-7 items-center justify-center rounded-lg" :class="LOOK_CLASSES[TOILET_TYPE_LOOK[entry.type]]">
              <KindIcon :look="TOILET_TYPE_LOOK[entry.type]" :size="16" />
            </span>
            <span class="flex-1 text-sm font-semibold text-slate-900">
              {{ entry.type === 'PEE' ? strings.form.typePee : entry.type === 'VOMIT' ? strings.form.typeVomit : strings.form.typePoop }}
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
        {{ submitLabel }}
      </button>
    </div>
  </form>
  <!-- Outside the form so that Enter in the time field does not submit the entry. -->
  <TimeSheet v-if="timeSheetOpen" :model-value="time" @update:model-value="setTime" @close="timeSheetOpen = false" />
</template>
