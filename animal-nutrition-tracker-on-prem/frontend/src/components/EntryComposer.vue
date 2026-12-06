<script setup lang="ts">
import { computed, ref } from 'vue';
import { strings } from '../strings';
import { ENTRY_KINDS, LOOK_CLASSES, type KindId } from '../entryKinds';
import { FOOD_TYPES, type FoodType } from '../foodTypes';
import BottomSheet from './BottomSheet.vue';
import EntryForm from './EntryForm.vue';
import KindIcon from './icons/KindIcon.vue';

/**
 * The "new entry" modal. It opens on a picker of everything that can be logged, grouped (food and
 * drink, toilet, other); choosing a tile shows the form for it. A new kind of record is one more item in
 * ENTRY_KINDS plus whatever fields its form needs. Prepared food has one more step in between: the user
 * says whether it is dry, wet or a mix, and the form then asks for what that type needs.
 */
defineOptions({ inheritAttrs: false });
const emit = defineEmits<{ close: [] }>();

const chosen = ref<KindId | null>(null);
const foodType = ref<FoodType | null>(null);

/** Prepared food waits for its type before showing a form. */
const showFoodTypes = computed(() => chosen.value === 'prepared-food' && foodType.value === null);
const showForm = computed(() => chosen.value !== null && !showFoodTypes.value);

const FOOD_TYPE_LOOKS: Record<FoodType, { badge: string; classes: string }> = {
  dry: { badge: 'DRY', classes: 'bg-amber-100 text-amber-800' },
  wet: { badge: 'WET', classes: 'bg-rose-100 text-rose-800' },
  mix: { badge: 'MIX', classes: 'bg-indigo-100 text-indigo-700' },
};

function goBack() {
  if (foodType.value !== null) foodType.value = null;
  else chosen.value = null;
}

const groups = computed(() => [
  { id: 'nutrition', label: strings.composer.groupNutrition, kinds: ENTRY_KINDS.filter((k) => k.group === 'nutrition') },
  { id: 'toilet', label: strings.composer.groupToilet, kinds: ENTRY_KINDS.filter((k) => k.group === 'toilet') },
  { id: 'other', label: strings.composer.groupOther, kinds: ENTRY_KINDS.filter((k) => k.group === 'other') },
]);
const title = computed(() => {
  if (!chosen.value) return strings.composer.title;
  if (chosen.value === 'prepared-food' && foodType.value) return strings.composer.foodTypes[foodType.value];
  return strings.composer.kinds[chosen.value];
});
</script>

<template>
  <BottomSheet :title="title" tall :back="chosen !== null" @close="emit('close')" @back="goBack">
    <EntryForm v-if="showForm && chosen" :key="`${chosen}:${foodType}`" :kind="chosen" :food-type="foodType ?? undefined" v-bind="$attrs" />

    <div v-else-if="showFoodTypes" class="space-y-3" data-testid="food-type-picker">
      <div class="text-[13px] font-semibold text-slate-600">{{ strings.composer.foodTypePrompt }}</div>
      <div class="grid gap-2.5">
        <button
          v-for="type in FOOD_TYPES"
          :key="type"
          type="button"
          :data-testid="`food-type-${type}`"
          class="flex items-center gap-3 rounded-2xl border border-slate-300 bg-white p-3 text-left hover:bg-slate-50 active:bg-slate-100"
          @click="foodType = type"
        >
          <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[11px] font-extrabold" :class="FOOD_TYPE_LOOKS[type].classes">
            {{ FOOD_TYPE_LOOKS[type].badge }}
          </span>
          <span>
            <span class="block text-[15px] font-bold text-slate-900">{{ strings.composer.foodTypes[type] }}</span>
            <span class="block text-xs text-slate-600">{{ strings.composer.foodTypeHints[type] }}</span>
          </span>
        </button>
      </div>
    </div>

    <div v-else class="space-y-5" data-testid="entry-kind-picker">
      <section v-for="group in groups" :key="group.id" :data-testid="`kind-group-${group.id}`">
        <h3 class="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-600">{{ group.label }}</h3>
        <div class="grid grid-cols-2 gap-2.5">
          <button
            v-for="kind in group.kinds"
            :key="kind.id"
            type="button"
            :data-testid="`kind-${kind.id}`"
            class="flex min-h-[80px] flex-col justify-between rounded-2xl border border-slate-300 bg-white p-3 text-left hover:bg-slate-50 active:bg-slate-100"
            @click="chosen = kind.id"
          >
            <span class="flex h-10 w-10 items-center justify-center rounded-xl" :class="LOOK_CLASSES[kind.look]">
              <KindIcon :look="kind.look" />
            </span>
            <span class="text-[15px] font-bold text-slate-900">{{ strings.composer.kinds[kind.id] }}</span>
          </button>
        </div>
      </section>
    </div>
  </BottomSheet>
</template>
