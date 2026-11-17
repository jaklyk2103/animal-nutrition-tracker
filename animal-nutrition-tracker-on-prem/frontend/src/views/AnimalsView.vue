<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { strings } from '../strings';
import {
  acceptInvitation,
  createAnimal,
  declineInvitation,
  deleteAnimal,
  updateAnimal,
  type Animal,
  type AnimalPayload,
} from '../api/client';
import {
  activeAnimals,
  animalsError,
  animalsLoaded,
  invitations,
  refreshAnimals,
  selectedAnimalId,
} from '../animals/store';
import AnimalAvatar from '../components/AnimalAvatar.vue';
import AnimalFormSheet from '../components/AnimalFormSheet.vue';
import PencilSquareIcon from '../components/icons/PencilSquareIcon.vue';
import ShareSheet from '../components/ShareSheet.vue';

const router = useRouter();
const error = ref('');
const busy = ref(false);
const formError = ref('');
const adding = ref(false);
const editing = ref<Animal | null>(null);
const sharing = ref<Animal | null>(null);

const showOnboarding = computed(
  () => animalsLoaded.value && activeAnimals.value.length === 0 && invitations.value.length === 0
);

function peopleLabel(animal: Animal): string {
  const count = animal.members.filter((m) => m.status === 'active').length;
  return count === 1 ? strings.animals.onePerson : `${count} ${strings.animals.people}`;
}

function open(animal: Animal): void {
  void router.push({ name: 'today', params: { animalId: animal.id } });
}

async function guarded(fallback: string, work: () => Promise<void>, target: 'page' | 'form' = 'page'): Promise<void> {
  busy.value = true;
  error.value = '';
  formError.value = '';
  try {
    await work();
  } catch (err) {
    const message = err instanceof Error ? err.message : fallback;
    if (target === 'form') formError.value = message;
    else error.value = message;
  } finally {
    busy.value = false;
  }
}

function closeForm(): void {
  adding.value = false;
  editing.value = null;
  formError.value = '';
}

function saveAnimal(payload: AnimalPayload): Promise<void> {
  return guarded(
    strings.animals.errors.save,
    async () => {
      if (editing.value) {
        await updateAnimal(editing.value.id, payload);
        closeForm();
        await refreshAnimals();
      } else {
        const created = await createAnimal(payload);
        closeForm();
        await refreshAnimals();
        open(created);
      }
    },
    'form'
  );
}

function removeAnimal(): Promise<void> {
  const target = editing.value;
  if (!target) return Promise.resolve();
  return guarded(
    strings.animals.errors.delete,
    async () => {
      await deleteAnimal(target.id);
      closeForm();
      await refreshAnimals();
      if (target.id === selectedAnimalId.value) await router.replace({ name: 'home' });
    },
    'form'
  );
}

function respond(animal: Animal, accept: boolean): Promise<void> {
  return guarded(strings.animals.errors.respond, async () => {
    if (accept) {
      await acceptInvitation(animal.id);
      await refreshAnimals();
      open(animal);
    } else {
      await declineInvitation(animal.id);
      await refreshAnimals();
    }
  });
}

async function onLeft(): Promise<void> {
  const left = sharing.value;
  sharing.value = null;
  await refreshAnimals();
  if (left && left.id === selectedAnimalId.value) await router.replace({ name: 'home' });
}

onMounted(refreshAnimals);
</script>

<template>
  <div class="space-y-4">
    <div class="flex items-center justify-between">
      <h2 class="text-lg font-semibold text-slate-900">{{ strings.animals.heading }}</h2>
      <button
        v-if="!showOnboarding"
        type="button"
        data-testid="add-animal-button"
        class="min-h-10 rounded-md bg-indigo-600 px-3 text-sm font-semibold text-white"
        @click="adding = true"
      >
        + {{ strings.animals.add }}
      </button>
    </div>

    <p v-if="error || animalsError" data-testid="animals-error" class="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
      {{ error || animalsError }}
    </p>

    <section v-if="invitations.length > 0" class="space-y-2" data-testid="invitations">
      <h3 class="text-xs font-medium uppercase tracking-wide text-slate-500">{{ strings.animals.invitationsTitle }}</h3>
      <div
        v-for="animal in invitations"
        :key="animal.id"
        data-testid="invitation"
        class="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50 p-3"
      >
        <div class="flex items-center gap-3">
          <AnimalAvatar :id="animal.id" :name="animal.name" :species="animal.species" size="lg" />
          <p class="text-sm text-slate-800">
            <span class="font-semibold">{{ animal.name }}</span>
          </p>
        </div>
        <div class="flex gap-2">
          <button
            type="button"
            data-testid="invitation-accept"
            :disabled="busy"
            class="min-h-11 flex-1 rounded-md bg-indigo-600 text-sm font-semibold text-white disabled:opacity-50"
            @click="respond(animal, true)"
          >
            {{ strings.animals.accept }}
          </button>
          <button
            type="button"
            data-testid="invitation-decline"
            :disabled="busy"
            class="min-h-11 flex-1 rounded-md border border-slate-300 bg-white text-sm font-medium text-slate-700 disabled:opacity-50"
            @click="respond(animal, false)"
          >
            {{ strings.animals.decline }}
          </button>
        </div>
      </div>
    </section>

    <section v-if="showOnboarding" data-testid="onboarding" class="space-y-3 rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm">
      <div class="text-4xl" aria-hidden="true">🐾</div>
      <h3 class="text-base font-semibold text-slate-900">{{ strings.animals.emptyTitle }}</h3>
      <p class="text-sm text-slate-600">{{ strings.animals.emptyText }}</p>
      <button
        type="button"
        data-testid="onboarding-add"
        class="min-h-11 rounded-md bg-indigo-600 px-4 text-sm font-semibold text-white"
        @click="adding = true"
      >
        {{ strings.animals.add }}
      </button>
    </section>

    <ul class="space-y-3">
      <li
        v-for="animal in activeAnimals"
        :key="animal.id"
        data-testid="animal-card"
        class="rounded-xl border bg-white p-3 shadow-sm"
        :class="animal.id === selectedAnimalId ? 'border-indigo-400' : 'border-slate-200'"
      >
        <div class="flex items-center gap-3">
          <AnimalAvatar :id="animal.id" :name="animal.name" :species="animal.species" size="lg" />
          <div class="min-w-0 flex-1">
            <div class="truncate text-base font-semibold text-slate-900">{{ animal.name }}</div>
            <div class="text-xs text-slate-500">
              {{ animal.role === 'owner' ? strings.animals.owner : strings.animals.member }} · {{ peopleLabel(animal) }}
            </div>
          </div>
        </div>
        <div class="mt-3 flex gap-2">
          <button
            type="button"
            data-testid="animal-select"
            class="min-h-11 flex-1 rounded-md text-sm font-semibold"
            :class="
              animal.id === selectedAnimalId
                ? 'bg-indigo-50 text-indigo-700'
                : 'bg-indigo-600 text-white'
            "
            @click="open(animal)"
          >
            {{ animal.id === selectedAnimalId ? strings.animals.selected : strings.animals.select }}
          </button>
          <button
            type="button"
            data-testid="animal-share"
            class="min-h-11 flex-1 rounded-md border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
            @click="sharing = animal"
          >
            {{ strings.animals.share }}
          </button>
          <button
            type="button"
            data-testid="animal-edit"
            class="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-md border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
            @click="editing = animal"
          >
            <PencilSquareIcon />
            {{ strings.animals.edit }}
          </button>
        </div>
      </li>
    </ul>

    <AnimalFormSheet
      v-if="adding || editing"
      :animal="editing ?? undefined"
      :busy="busy"
      :error="formError"
      @close="closeForm"
      @save="saveAnimal"
      @delete="removeAnimal"
    />
    <ShareSheet
      v-if="sharing"
      :animal="sharing"
      @close="sharing = null"
      @changed="refreshAnimals"
      @left="onLeft"
    />
  </div>
</template>
