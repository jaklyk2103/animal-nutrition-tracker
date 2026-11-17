<script setup lang="ts">
import { computed, ref } from 'vue';
import { strings } from '../strings';
import type { Animal, AnimalPayload, Factors, Species } from '../api/client';
import { DEFAULT_FACTORS } from '../nutritionConfig';
import BottomSheet from './BottomSheet.vue';

const props = defineProps<{ animal?: Animal; busy?: boolean; error?: string }>();
const emit = defineEmits<{
  close: [];
  save: [payload: AnimalPayload];
  delete: [];
}>();

const name = ref(props.animal?.name ?? '');
const species = ref<Species>(props.animal?.species ?? 'cat');
const isOwner = computed(() => !props.animal || props.animal.role === 'owner');
const factors = ref<Factors>({ ...(props.animal?.factors ?? DEFAULT_FACTORS) });
const confirmingDelete = ref(false);

const factorFields: { key: keyof Factors; label: () => string; max: number }[] = [
  { key: 'kcalPer100gDry', label: () => strings.animals.kcalDry, max: 1000 },
  { key: 'kcalPer100gWet', label: () => strings.animals.kcalWet, max: 1000 },
  { key: 'waterPercentDry', label: () => strings.animals.waterDry, max: 100 },
  { key: 'waterPercentWet', label: () => strings.animals.waterWet, max: 100 },
];

// Blank or out-of-range inputs would be refused by the server, so keep Save disabled instead.
const factorsValid = computed(() =>
  factorFields.every(({ key, max }) => {
    const value = factors.value[key];
    return typeof value === 'number' && value >= 0 && value <= max;
  })
);

const speciesOptions: { value: Species; label: () => string }[] = [
  { value: 'cat', label: () => strings.animals.speciesCat },
  { value: 'dog', label: () => strings.animals.speciesDog },
  { value: 'other', label: () => strings.animals.speciesOther },
];

function submit(): void {
  const trimmed = name.value.trim();
  if (trimmed && factorsValid.value) emit('save', { name: trimmed, species: species.value, factors: { ...factors.value } });
}
</script>

<template>
  <BottomSheet :title="animal ? strings.animals.editTitle : strings.animals.addTitle" @close="emit('close')">
    <form class="space-y-4" data-testid="animal-form" @submit.prevent="submit">
      <label class="block text-sm font-medium text-slate-700">
        {{ strings.animals.name }}
        <input
          v-model="name"
          :disabled="!isOwner"
          data-testid="animal-name-input"
          type="text"
          maxlength="60"
          required
          class="mt-1 block min-h-11 w-full rounded-md border border-slate-300 px-3 text-base"
        />
      </label>
      <div>
        <div class="text-sm font-medium text-slate-700">{{ strings.animals.species }}</div>
        <div class="mt-1 flex gap-2" role="group" :aria-label="strings.animals.species">
          <button
            v-for="option in speciesOptions"
            :key="option.value"
            type="button"
            data-testid="animal-species-option"
            :aria-pressed="species === option.value"
            :disabled="!isOwner"
            class="min-h-11 flex-1 rounded-md border text-sm font-medium"
            :class="
              species === option.value
                ? 'border-indigo-600 bg-indigo-600 text-white disabled:opacity-60'
                : 'border-slate-300 bg-white text-slate-700 disabled:opacity-60'
            "
            @click="species = option.value"
          >
            {{ option.label() }}
          </button>
        </div>
      </div>
      <fieldset class="space-y-2" data-testid="animal-factors">
        <legend class="text-sm font-medium text-slate-700">{{ strings.animals.nutritionTitle }}</legend>
        <p class="text-xs text-slate-500">{{ strings.animals.nutritionHint }}</p>
        <div class="grid grid-cols-2 gap-2">
          <label v-for="field in factorFields" :key="field.key" class="block text-xs font-medium text-slate-600">
            {{ field.label() }}
            <input
              v-model.number="factors[field.key]"
              :data-testid="`factor-${field.key}`"
              type="number"
              inputmode="decimal"
              min="0"
              :max="field.max"
              step="any"
              class="mt-1 block min-h-11 w-full rounded-md border border-slate-300 px-3 text-base"
            />
          </label>
        </div>
      </fieldset>
      <p v-if="error" data-testid="animal-form-error" class="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
        {{ error }}
      </p>
      <button
        type="submit"
        data-testid="animal-save"
        :disabled="busy || !name.trim() || !factorsValid"
        class="min-h-11 w-full rounded-md bg-indigo-600 text-sm font-semibold text-white disabled:opacity-50"
      >
        {{ strings.animals.save }}
      </button>

      <template v-if="animal && animal.role === 'owner'">
        <button
          v-if="!confirmingDelete"
          type="button"
          data-testid="animal-delete"
          class="min-h-11 w-full rounded-md border border-red-200 text-sm font-medium text-red-700 hover:bg-red-50"
          @click="confirmingDelete = true"
        >
          {{ strings.animals.deleteAnimal }}
        </button>
        <div v-else class="space-y-2 rounded-md bg-red-50 px-3 py-3 text-sm text-red-800" data-testid="animal-delete-confirm">
          <p>{{ strings.animals.deleteQuestion }}</p>
          <div class="flex gap-2">
            <button
              type="button"
              data-testid="animal-delete-confirm-button"
              :disabled="busy"
              class="min-h-11 flex-1 rounded-md bg-red-600 font-semibold text-white disabled:opacity-50"
              @click="emit('delete')"
            >
              {{ strings.animals.confirm }}
            </button>
            <button
              type="button"
              class="min-h-11 flex-1 rounded-md border border-red-200 bg-white font-medium"
              @click="confirmingDelete = false"
            >
              {{ strings.animals.cancel }}
            </button>
          </div>
        </div>
      </template>
    </form>
  </BottomSheet>
</template>
