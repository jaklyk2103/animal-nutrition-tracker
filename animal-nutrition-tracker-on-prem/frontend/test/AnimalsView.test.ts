import { describe, it, expect, vi, beforeEach } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import AnimalsView from '../src/views/AnimalsView.vue';
import { animals, animalsLoaded, selectAnimal } from '../src/animals/store';
import * as client from '../src/api/client';
import type { Animal } from '../src/api/client';
import { DEFAULT_FACTORS } from '../src/nutritionConfig';

const push = vi.fn();
const replace = vi.fn();
vi.mock('vue-router', () => ({ useRouter: () => ({ push, replace }) }));
vi.mock('../src/auth/keycloak', () => ({ currentEmail: () => 'owner@x.io', getAccessToken: vi.fn(), logout: vi.fn() }));
vi.mock('../src/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/api/client')>()),
  getAnimals: vi.fn(),
  createAnimal: vi.fn(),
  updateAnimal: vi.fn(),
  deleteAnimal: vi.fn(),
  acceptInvitation: vi.fn(),
  declineInvitation: vi.fn(),
}));

const daisy: Animal = {
  id: 'a1',
  name: 'Daisy',
  species: 'cat',
  factors: DEFAULT_FACTORS,
  role: 'owner',
  status: 'active',
  members: [
    { email: 'owner@x.io', role: 'owner', status: 'active' },
    { email: 'friend@x.io', role: 'member', status: 'active' },
  ],
};
const rex: Animal = { id: 'a2', name: 'Rex', species: 'dog', factors: DEFAULT_FACTORS, role: 'member', status: 'pending', members: [] };

function setList(list: Animal[]) {
  vi.mocked(client.getAnimals).mockResolvedValue(list);
  animals.value = list;
  animalsLoaded.value = true;
}

async function mountView() {
  const wrapper = mount(AnimalsView);
  await flushPromises();
  return wrapper;
}

describe('AnimalsView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    selectAnimal('a1');
  });

  it('lists active animals with role and people count', async () => {
    setList([daisy]);
    const wrapper = await mountView();
    const card = wrapper.find('[data-testid="animal-card"]');
    expect(card.text()).toContain('Daisy');
    expect(card.text()).toContain('Owner');
    expect(card.text()).toContain('2 people');
    expect(card.find('[data-testid="animal-select"]').text()).toBe('Selected');
  });

  it('shows onboarding when the user has no animals and creates the first one', async () => {
    setList([]);
    vi.mocked(client.createAnimal).mockResolvedValue(daisy);
    const wrapper = await mountView();
    expect(wrapper.find('[data-testid="onboarding"]').exists()).toBe(true);
    await wrapper.find('[data-testid="onboarding-add"]').trigger('click');
    await wrapper.find('[data-testid="animal-name-input"]').setValue('  Daisy ');
    await wrapper.findAll('[data-testid="animal-species-option"]')[1].trigger('click');
    await wrapper.find('[data-testid="animal-form"]').trigger('submit');
    await flushPromises();
    expect(client.createAnimal).toHaveBeenCalledWith({ name: 'Daisy', species: 'dog', factors: DEFAULT_FACTORS });
    expect(push).toHaveBeenCalledWith({ name: 'today', params: { animalId: 'a1' } });
  });

  it('does not show onboarding when only an invitation is waiting', async () => {
    setList([rex]);
    const wrapper = await mountView();
    expect(wrapper.find('[data-testid="onboarding"]').exists()).toBe(false);
    expect(wrapper.findAll('[data-testid="invitation"]')).toHaveLength(1);
  });

  it('accepts an invitation and opens the animal', async () => {
    setList([daisy, rex]);
    vi.mocked(client.acceptInvitation).mockResolvedValue({ ...rex, status: 'active' });
    const wrapper = await mountView();
    await wrapper.find('[data-testid="invitation-accept"]').trigger('click');
    await flushPromises();
    expect(client.acceptInvitation).toHaveBeenCalledWith('a2');
    expect(push).toHaveBeenCalledWith({ name: 'today', params: { animalId: 'a2' } });
  });

  it('declines an invitation', async () => {
    setList([daisy, rex]);
    vi.mocked(client.declineInvitation).mockResolvedValue();
    const wrapper = await mountView();
    await wrapper.find('[data-testid="invitation-decline"]').trigger('click');
    await flushPromises();
    expect(client.declineInvitation).toHaveBeenCalledWith('a2');
    expect(push).not.toHaveBeenCalled();
  });

  it('selecting a card navigates to that animal', async () => {
    setList([daisy]);
    const wrapper = await mountView();
    await wrapper.find('[data-testid="animal-select"]').trigger('click');
    expect(push).toHaveBeenCalledWith({ name: 'today', params: { animalId: 'a1' } });
  });

  it('every member can open the editor, and rename saves through the API', async () => {
    setList([daisy, { ...rex, status: 'active' }]);
    vi.mocked(client.updateAnimal).mockResolvedValue(daisy);
    const wrapper = await mountView();
    expect(wrapper.findAll('[data-testid="animal-edit"]')).toHaveLength(2);
    await wrapper.find('[data-testid="animal-edit"]').trigger('click');
    await wrapper.find('[data-testid="animal-name-input"]').setValue('Dee');
    await wrapper.find('[data-testid="animal-form"]').trigger('submit');
    await flushPromises();
    expect(client.updateAnimal).toHaveBeenCalledWith('a1', { name: 'Dee', species: 'cat', factors: DEFAULT_FACTORS });
    expect(wrapper.find('[data-testid="bottom-sheet"]').exists()).toBe(false);
  });

  it('members can tune factors but not rename or delete', async () => {
    setList([{ ...daisy, role: 'member' }]);
    const wrapper = await mountView();
    await wrapper.find('[data-testid="animal-edit"]').trigger('click');
    expect(wrapper.find('[data-testid="animal-name-input"]').attributes('disabled')).toBeDefined();
    expect(wrapper.find('[data-testid="animal-delete"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="factor-kcalPer100gDry"]').attributes('disabled')).toBeUndefined();
  });

  it('deleting the selected animal leads back home after confirmation', async () => {
    setList([daisy]);
    vi.mocked(client.deleteAnimal).mockResolvedValue();
    const wrapper = await mountView();
    await wrapper.find('[data-testid="animal-edit"]').trigger('click');
    await wrapper.find('[data-testid="animal-delete"]').trigger('click');
    expect(client.deleteAnimal).not.toHaveBeenCalled();
    await wrapper.find('[data-testid="animal-delete-confirm-button"]').trigger('click');
    await flushPromises();
    expect(client.deleteAnimal).toHaveBeenCalledWith('a1');
    expect(replace).toHaveBeenCalledWith({ name: 'home' });
  });

  it('saves changed calorie factors and blocks invalid ones', async () => {
    setList([daisy]);
    vi.mocked(client.updateAnimal).mockResolvedValue(daisy);
    const wrapper = await mountView();
    await wrapper.find('[data-testid="animal-edit"]').trigger('click');
    expect((wrapper.find('[data-testid="factor-kcalPer100gDry"]').element as HTMLInputElement).value).toBe('350');
    await wrapper.find('[data-testid="factor-waterPercentWet"]').setValue('150');
    expect(wrapper.find('[data-testid="animal-save"]').attributes('disabled')).toBeDefined();
    await wrapper.find('[data-testid="factor-waterPercentWet"]').setValue('80');
    await wrapper.find('[data-testid="factor-kcalPer100gDry"]').setValue('380');
    await wrapper.find('[data-testid="animal-form"]').trigger('submit');
    await flushPromises();
    expect(client.updateAnimal).toHaveBeenCalledWith('a1', {
      name: 'Daisy',
      species: 'cat',
      factors: { ...DEFAULT_FACTORS, kcalPer100gDry: 380, waterPercentWet: 80 },
    });
  });

  it('shows the server error inside the form when saving fails', async () => {
    setList([daisy]);
    vi.mocked(client.updateAnimal).mockRejectedValue(new Error('name is required'));
    const wrapper = await mountView();
    await wrapper.find('[data-testid="animal-edit"]').trigger('click');
    await wrapper.find('[data-testid="animal-form"]').trigger('submit');
    await flushPromises();
    expect(wrapper.find('[data-testid="animal-form-error"]').text()).toBe('name is required');
  });

  it('opens the share sheet with the people on the animal', async () => {
    setList([daisy]);
    const wrapper = await mountView();
    await wrapper.find('[data-testid="animal-share"]').trigger('click');
    expect(wrapper.findAll('[data-testid="member-row"]')).toHaveLength(2);
    expect(wrapper.find('[data-testid="invite-form"]').exists()).toBe(true);
  });
});
