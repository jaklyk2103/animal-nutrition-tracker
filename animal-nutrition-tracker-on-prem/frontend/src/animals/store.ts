import { computed, ref } from 'vue';
import { getAnimals, setSelectedAnimalId, type Animal } from '../api/client';

const LAST_ANIMAL_KEY = 'animal-nutrition-tracker:lastAnimal';

export const animals = ref<Animal[]>([]);
export const animalsLoaded = ref(false);
export const animalsError = ref('');
export const selectedAnimalId = ref<string | null>(null);

export const activeAnimals = computed(() => animals.value.filter((a) => a.status === 'active'));
export const invitations = computed(() => animals.value.filter((a) => a.status === 'pending'));
export const selectedAnimal = computed(() => activeAnimals.value.find((a) => a.id === selectedAnimalId.value) ?? null);

function readLastAnimal(): string | null {
  try {
    return localStorage.getItem(LAST_ANIMAL_KEY);
  } catch {
    return null;
  }
}

export async function refreshAnimals(): Promise<void> {
  try {
    animals.value = await getAnimals();
    animalsError.value = '';
  } catch (err) {
    animalsError.value = err instanceof Error ? err.message : 'Failed to load animals';
  } finally {
    animalsLoaded.value = true;
  }
}

export async function ensureAnimalsLoaded(): Promise<void> {
  if (!animalsLoaded.value) await refreshAnimals();
}

/** Where the app opens: the last used animal if it is still available, else the first one. */
export function defaultAnimalId(): string | null {
  const last = readLastAnimal();
  return activeAnimals.value.find((a) => a.id === last)?.id ?? activeAnimals.value[0]?.id ?? null;
}

export function selectAnimal(id: string | null): void {
  selectedAnimalId.value = id;
  setSelectedAnimalId(id);
  if (id) {
    try {
      localStorage.setItem(LAST_ANIMAL_KEY, id);
    } catch {
      // remembering the last animal is only a convenience
    }
  }
}
