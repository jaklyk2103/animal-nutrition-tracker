<script lang="ts">
// Open sheets, oldest first: Escape only closes the one on top when sheets are stacked.
const openSheets: symbol[] = [];
</script>

<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue';
import { strings } from '../strings';
import XMarkIcon from './icons/XMarkIcon.vue';

defineProps<{ title: string; tall?: boolean; back?: boolean }>();
const emit = defineEmits<{ close: []; back: [] }>();

const id = Symbol('bottom-sheet');
function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && openSheets[openSheets.length - 1] === id) emit('close');
}
onMounted(() => {
  openSheets.push(id);
  document.addEventListener('keydown', onKeydown);
});
onBeforeUnmount(() => {
  openSheets.splice(openSheets.indexOf(id), 1);
  document.removeEventListener('keydown', onKeydown);
});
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
      <div class="mb-3 flex items-center justify-between gap-1">
        <button
          v-if="back"
          type="button"
          data-testid="bottom-sheet-back"
          :aria-label="strings.composer.back"
          class="-ml-2 flex h-11 w-11 items-center justify-center rounded-md text-slate-700 hover:bg-slate-100"
          @click="emit('back')"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <h2 class="flex-1 text-base font-semibold text-slate-900">{{ title }}</h2>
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
