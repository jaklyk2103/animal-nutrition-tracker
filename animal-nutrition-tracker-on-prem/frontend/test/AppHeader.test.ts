import { describe, it, expect, vi, afterEach } from 'vitest';
import { mount } from '@vue/test-utils';
import AppHeader from '../src/components/AppHeader.vue';
import { animals, selectAnimal } from '../src/animals/store';
import type { Animal } from '../src/api/client';
import { DEFAULT_FACTORS } from '../src/nutritionConfig';

const push = vi.fn();
vi.mock('vue-router', () => ({
  useRouter: () => ({ currentRoute: { value: { name: 'history' } }, push }),
}));

const logout = vi.fn();
vi.mock('../src/auth/keycloak', () => ({ logout: (...args: unknown[]) => logout(...args) }));

describe('AppHeader', () => {
  it('renders the app name', () => {
    const wrapper = mount(AppHeader);
    expect(wrapper.find('[data-testid="app-header-name"]').text()).toBe('Animal NutriTracker');
  });

  it('renders the language toggle', () => {
    const wrapper = mount(AppHeader);
    expect(wrapper.findAll('[data-testid="language-toggle-button"]')).toHaveLength(2);
  });

  it('logs out when the logout button is clicked', async () => {
    const wrapper = mount(AppHeader);
    await wrapper.find('[data-testid="logout-button"]').trigger('click');
    expect(logout).toHaveBeenCalled();
  });

  describe('animal pill', () => {
    const animal = (id: string, name: string): Animal => ({
      id,
      name,
      species: 'cat',
      factors: DEFAULT_FACTORS,
      role: 'owner',
      status: 'active',
      members: [],
    });

    afterEach(() => {
      animals.value = [];
      selectAnimal(null);
      push.mockClear();
    });

    it('is hidden unless asked for and an animal is selected', () => {
      animals.value = [animal('a1', 'Daisy')];
      selectAnimal('a1');
      expect(mount(AppHeader).find('[data-testid="animal-pill"]').exists()).toBe(false);
      expect(mount(AppHeader, { props: { showAnimal: true } }).find('[data-testid="animal-pill"]').exists()).toBe(true);
    });

    it('opens the switch sheet and keeps the current screen when picking another animal', async () => {
      animals.value = [animal('a1', 'Daisy'), animal('a2', 'Rex')];
      selectAnimal('a1');
      const wrapper = mount(AppHeader, { props: { showAnimal: true } });
      await wrapper.find('[data-testid="animal-pill"]').trigger('click');
      const options = wrapper.findAll('[data-testid="switch-animal-option"]');
      expect(options).toHaveLength(2);
      await options[1].trigger('click');
      expect(push).toHaveBeenCalledWith({ name: 'history', params: { animalId: 'a2' } });
      expect(wrapper.find('[data-testid="bottom-sheet"]').exists()).toBe(false);
    });

    it('leads to the Animals screen from the sheet', async () => {
      animals.value = [animal('a1', 'Daisy')];
      selectAnimal('a1');
      const wrapper = mount(AppHeader, { props: { showAnimal: true } });
      await wrapper.find('[data-testid="animal-pill"]').trigger('click');
      await wrapper.find('[data-testid="switch-animal-manage"]').trigger('click');
      expect(push).toHaveBeenCalledWith({ name: 'animals' });
    });
  });
});
