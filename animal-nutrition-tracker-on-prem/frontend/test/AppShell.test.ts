import { describe, it, expect, afterEach, vi } from 'vitest';
import { mount, RouterLinkStub } from '@vue/test-utils';
import { nextTick } from 'vue';
import AppShell from '../src/components/AppShell.vue';
import { setLanguage } from '../src/strings';
import { animals, selectAnimal } from '../src/animals/store';
import type { Animal } from '../src/api/client';
import { DEFAULT_FACTORS } from '../src/nutritionConfig';

vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRouter: () => ({ currentRoute: { value: { name: 'today' } }, push: vi.fn() }),
}));

const daisy: Animal = { id: 'a1', name: 'Daisy', species: 'cat', factors: DEFAULT_FACTORS, role: 'owner', status: 'active', members: [] };
const invite: Animal = { id: 'a2', name: 'Rex', species: 'dog', factors: DEFAULT_FACTORS, role: 'member', status: 'pending', members: [] };

describe('AppShell', () => {
  afterEach(() => {
    setLanguage('en');
    animals.value = [];
    selectAnimal(null);
  });

  it('links Today and History to the selected animal', () => {
    animals.value = [daisy];
    selectAnimal('a1');
    const wrapper = mount(AppShell, {
      props: { activeRouteName: 'today' },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    const links = wrapper.findAllComponents(RouterLinkStub);
    expect(links[0].props('to')).toEqual({ name: 'today', params: { animalId: 'a1' } });
    expect(links[1].props('to')).toEqual({ name: 'history', params: { animalId: 'a1' } });
    expect(links[2].props('to')).toEqual({ name: 'animals', params: undefined });
  });

  it('shows the selected animal in the header on animal screens only', () => {
    animals.value = [daisy];
    selectAnimal('a1');
    const onToday = mount(AppShell, {
      props: { activeRouteName: 'today' },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    expect(onToday.find('[data-testid="animal-pill-name"]').text()).toBe('Daisy');
    const onAnimals = mount(AppShell, {
      props: { activeRouteName: 'animals' },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    expect(onAnimals.find('[data-testid="animal-pill"]').exists()).toBe(false);
  });

  it('badges the Animals tab while an invitation is waiting', () => {
    animals.value = [daisy, invite];
    const wrapper = mount(AppShell, {
      props: { activeRouteName: 'today' },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    expect(wrapper.findAll('[data-testid="nav-badge"]').length).toBeGreaterThan(0);
  });

  it('renders both nav items with their labels in both nav bars', () => {
    const wrapper = mount(AppShell, {
      props: { activeRouteName: 'today' },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    const items = wrapper.findAll('[data-testid="nav-item"]');
    expect(items).toHaveLength(6); // 3 items × 2 nav bars (desktop + mobile)
    expect(wrapper.text()).toContain('Today');
    expect(wrapper.text()).toContain('History');
    expect(wrapper.text()).toContain('Animals');
  });

  it('marks the Today item active when activeRouteName is "today"', () => {
    const wrapper = mount(AppShell, {
      props: { activeRouteName: 'today' },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    const items = wrapper.findAll('[data-testid="nav-item"]');
    expect(items[0].classes()).toContain('bg-slate-700');
    expect(items[1].classes()).not.toContain('bg-slate-700');
  });

  it('marks the History item active for the day-detail route too', () => {
    const wrapper = mount(AppShell, {
      props: { activeRouteName: 'day-detail' },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    const items = wrapper.findAll('[data-testid="nav-item"]');
    expect(items[1].classes()).toContain('bg-slate-700');
    expect(items[0].classes()).not.toContain('bg-slate-700');
  });

  it('renders slot content', () => {
    const wrapper = mount(AppShell, {
      props: { activeRouteName: 'today' },
      global: { stubs: { RouterLink: RouterLinkStub } },
      slots: { default: '<div data-testid="page-content">Hello</div>' },
    });
    expect(wrapper.find('[data-testid="page-content"]').exists()).toBe(true);
  });

  it('renders the app header above the existing layout', () => {
    const wrapper = mount(AppShell, {
      props: { activeRouteName: 'today' },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    expect(wrapper.find('[data-testid="app-header-name"]').text()).toBe('Animal NutriTracker');
    expect(wrapper.findAll('[data-testid="nav-item"]')).toHaveLength(6);
  });

  it('re-renders nav item labels in Polish after switching language', async () => {
    const wrapper = mount(AppShell, {
      props: { activeRouteName: 'today' },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });

    setLanguage('pl');
    await nextTick();

    expect(wrapper.text()).toContain('Dzisiaj');
    expect(wrapper.text()).toContain('Historia');
    expect(wrapper.text()).not.toContain('Today');
    expect(wrapper.text()).not.toContain('History');
  });
});
