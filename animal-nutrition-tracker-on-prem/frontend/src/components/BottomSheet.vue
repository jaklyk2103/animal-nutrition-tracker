<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue';
import { strings } from '../strings';
import XMarkIcon from './icons/XMarkIcon.vue';

defineProps<{ title: string; tall?: boolean }>();
const emit = defineEmits<{ close: [] }>();

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') emit('close');
}
onMounted(() => document.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => document.removeEventListener('keydown', onKeydown));
</script>

<template>
  <div class="fixed inset-0 z-40 flex items-end justify-center md:items-center" data-testid="bottom-sheet">
    <div class="absolute inset-0 bg-slate-900/40" data-testid="bottom-sheet-backdrop" @click="emit('close')" />
    <div
      role="dialog"
      aria-modal="true"
      :aria-label="title"
      :class="tall ? 'max-h-[92vh] min-h-[70vh]' : 'max-h-[85vh]'"
      class="relative w-full max-w-md overflow-y-auto rounded-t-2xl bg-white px-4 pb-[calc(env(safe-area-inset-bottom,0px)+1rem)] pt-4 shadow-xl md:rounded-2xl"
    >
      <div class="mb-3 flex items-center justify-between">
        <h2 class="text-base font-semibold text-slate-900">{{ title }}</h2>
        <button
          type="button"
          data-testid="bottom-sheet-close"
          :aria-label="strings.animals.close"
          class="flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100"
          @click="emit('close')"
        >
          <XMarkIcon />
        </button>
      </div>
      <slot />
    </div>
  </div>
</template>
