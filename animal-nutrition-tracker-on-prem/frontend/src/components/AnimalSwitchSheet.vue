<script setup lang="ts">
import { strings } from '../strings';
import { activeAnimals, selectedAnimalId } from '../animals/store';
import type { Animal } from '../api/client';
import AnimalAvatar from './AnimalAvatar.vue';
import BottomSheet from './BottomSheet.vue';
import CheckIcon from './icons/CheckIcon.vue';

const emit = defineEmits<{ close: []; pick: [animal: Animal]; manage: [] }>();
</script>

<template>
  <BottomSheet :title="strings.animals.switchTitle" @close="emit('close')">
    <ul class="space-y-1">
      <li v-for="animal in activeAnimals" :key="animal.id">
        <button
          type="button"
          data-testid="switch-animal-option"
          class="flex min-h-12 w-full items-center gap-3 rounded-lg px-2 text-left hover:bg-slate-50"
          :class="animal.id === selectedAnimalId ? 'bg-indigo-50' : ''"
          @click="emit('pick', animal)"
        >
          <AnimalAvatar :id="animal.id" :name="animal.name" :species="animal.species" />
          <span class="flex-1 text-sm font-medium text-slate-900">{{ animal.name }}</span>
          <CheckIcon v-if="animal.id === selectedAnimalId" class="text-indigo-600" />
        </button>
      </li>
    </ul>
    <button
      type="button"
      data-testid="switch-animal-manage"
      class="mt-3 flex min-h-11 w-full items-center justify-center rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
      @click="emit('manage')"
    >
      {{ strings.animals.manage }}
    </button>
  </BottomSheet>
</template>
