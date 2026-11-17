<script setup lang="ts">
import { computed, ref, type Component } from 'vue';
import { strings } from '../strings';
import BottomSheet from './BottomSheet.vue';
import EntryFormTabs from './EntryFormTabs.vue';

/**
 * The "new entry" modal. Each kind of record the app can log (today only nutrition) is one
 * item in `kinds`; a kind picker appears as soon as there is more than one, so adding e.g.
 * excretion later means adding an item here and a form component, not reworking the modal.
 */
type EntryKind = { id: string; label: string; component: Component };

defineOptions({ inheritAttrs: false });
defineProps<{ error?: string }>();
const emit = defineEmits<{ close: [] }>();

// Everything else (props and listeners such as onSubmit) is handed to the active kind's form.
const kinds: EntryKind[] = [{ id: 'nutrition', label: strings.composer.nutrition, component: EntryFormTabs }];
const activeKind = ref(kinds[0].id);
const active = computed(() => kinds.find((k) => k.id === activeKind.value) ?? kinds[0]);
</script>

<template>
  <BottomSheet :title="strings.composer.title" tall @close="emit('close')">
    <p v-if="error" data-testid="composer-error" class="mb-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
      {{ error }}
    </p>
    <div v-if="kinds.length > 1" class="mb-4 flex gap-2" role="tablist" data-testid="entry-kind-picker">
      <button
        v-for="kind in kinds"
        :key="kind.id"
        type="button"
        role="tab"
        :aria-selected="activeKind === kind.id"
        class="min-h-11 flex-1 rounded-lg border px-3 text-sm font-semibold"
        :class="activeKind === kind.id ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-slate-300 text-slate-700'"
        @click="activeKind = kind.id"
      >
        {{ kind.label }}
      </button>
    </div>
    <component :is="active.component" v-bind="$attrs" />
  </BottomSheet>
</template>
