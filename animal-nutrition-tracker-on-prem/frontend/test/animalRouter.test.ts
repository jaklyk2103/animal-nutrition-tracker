import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as client from '../src/api/client';
import type { Animal } from '../src/api/client';
import { DEFAULT_FACTORS } from '../src/nutritionConfig';

vi.mock('../src/auth/keycloak', () => ({ getAccessToken: vi.fn(), logout: vi.fn(), currentEmail: () => null }));
vi.mock('../src/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/api/client')>()),
  getAnimals: vi.fn(),
}));

const animal = (id: string, status: 'active' | 'pending' = 'active'): Animal => ({
  id,
  name: id,
  species: 'cat',
  factors: DEFAULT_FACTORS,
  role: 'owner',
  status,
  members: [],
});

async function freshRouter(list: Animal[], lastUsed?: string) {
  vi.resetModules();
  localStorage.clear();
  if (lastUsed) localStorage.setItem('animal-nutrition-tracker:lastAnimal', lastUsed);
  const clientMod = await import('../src/api/client');
  vi.mocked(clientMod.getAnimals).mockResolvedValue(list);
  const { router } = await import('../src/router');
  const store = await import('../src/animals/store');
  return { router, store };
}

describe('animal routing', () => {
  beforeEach(() => {
    vi.mocked(client.getAnimals).mockReset();
  });

  it('opens the first active animal by default', async () => {
    const { router } = await freshRouter([animal('pending-one', 'pending'), animal('a1'), animal('a2')]);
    await router.push('/');
    expect(router.currentRoute.value.fullPath).toBe('/animals/a1/today');
  });

  it('prefers the last used animal', async () => {
    const { router } = await freshRouter([animal('a1'), animal('a2')], 'a2');
    await router.push('/');
    expect(router.currentRoute.value.fullPath).toBe('/animals/a2/today');
  });

  it('ignores a last used animal that is no longer available', async () => {
    const { router } = await freshRouter([animal('a1')], 'gone');
    await router.push('/');
    expect(router.currentRoute.value.fullPath).toBe('/animals/a1/today');
  });

  it('sends users without animals to the Animals screen', async () => {
    const { router } = await freshRouter([]);
    await router.push('/');
    expect(router.currentRoute.value.name).toBe('animals');
  });

  it('selects the animal in the URL and remembers it', async () => {
    const { router, store } = await freshRouter([animal('a1'), animal('a2')]);
    await router.push('/animals/a2/history');
    expect(store.selectedAnimalId.value).toBe('a2');
    expect(localStorage.getItem('animal-nutrition-tracker:lastAnimal')).toBe('a2');
  });

  it('redirects an animal the user cannot use back to the default', async () => {
    const { router } = await freshRouter([animal('a1')]);
    await router.push('/animals/stranger/today');
    expect(router.currentRoute.value.fullPath).toBe('/animals/a1/today');
  });

  it('sends the old /history link to the default animal', async () => {
    const { router } = await freshRouter([animal('a1')]);
    await router.push('/history');
    expect(router.currentRoute.value.fullPath).toBe('/animals/a1/today');
  });

  it('remembers "finish day" separately for each animal', async () => {
    const { router } = await freshRouter([animal('a1'), animal('a2')]);
    const day = await import('../src/dayFinish');
    await router.push('/animals/a1/today');
    day.finishDay();
    expect(day.isDayFinished.value).toBe(true);
    await router.push('/animals/a2/today');
    expect(day.isDayFinished.value).toBe(false);
    await router.push('/animals/a1/today');
    expect(day.isDayFinished.value).toBe(true);
  });
});
