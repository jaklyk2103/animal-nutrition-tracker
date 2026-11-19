<script setup lang="ts">
import { computed, ref } from 'vue';
import { strings } from '../strings';
import { ENTRY_KINDS, LOOK_CLASSES, type KindId } from '../entryKinds';
import BottomSheet from './BottomSheet.vue';
import EntryForm from './EntryForm.vue';
import KindIcon from './icons/KindIcon.vue';

/**
 * The "new entry" modal. It opens on a picker of everything that can be logged, grouped (food and
 * drink, toilet); choosing a tile shows the form for it. A new kind of record is one more item in
 * ENTRY_KINDS plus whatever fields its form needs.
 */
defineOptions({ inheritAttrs: false });
defineProps<{ error?: string }>();
const emit = defineEmits<{ close: [] }>();

const chosen = ref<KindId | null>(null);

const groups = computed(() => [
  { id: 'nutrition', label: strings.composer.groupNutrition, kinds: ENTRY_KINDS.filter((k) => k.group === 'nutrition') },
  { id: 'toilet', label: strings.composer.groupToilet, kinds: ENTRY_KINDS.filter((k) => k.group === 'toilet') },
]);
const title = computed(() => (chosen.value ? strings.composer.kinds[chosen.value] : strings.composer.title));
</script>

<template>
  <BottomSheet :title="title" tall :back="chosen !== null" @close="emit('close')" @back="chosen = null">
    <p v-if="error" data-testid="composer-error" class="mb-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
      {{ error }}
    </p>

    <EntryForm v-if="chosen" :key="chosen" :kind="chosen" v-bind="$attrs" />

    <div v-else class="space-y-6" data-testid="entry-kind-picker">
      <section v-for="group in groups" :key="group.id" :data-testid="`kind-group-${group.id}`">
        <h3 class="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-600">{{ group.label }}</h3>
        <div class="grid grid-cols-2 gap-2.5">
          <button
            v-for="kind in group.kinds"
            :key="kind.id"
            type="button"
            :data-testid="`kind-${kind.id}`"
            class="flex min-h-[88px] flex-col justify-between rounded-2xl border border-slate-300 bg-white p-3.5 text-left hover:bg-slate-50 active:bg-slate-100"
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
