import { describe, it, expect, afterEach } from 'vitest';
import { mount, RouterLinkStub } from '@vue/test-utils';
import { nextTick } from 'vue';
import AppShell from '../src/components/AppShell.vue';
import { setLanguage } from '../src/strings';

describe('AppShell', () => {
  afterEach(() => {
    setLanguage('en');
  });

  it('renders both nav items with their labels in both nav bars', () => {
    const wrapper = mount(AppShell, {
      props: { activeRouteName: 'today' },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    const items = wrapper.findAll('[data-testid="nav-item"]');
    expect(items).toHaveLength(4); // 2 items × 2 nav bars (desktop + mobile)
    expect(wrapper.text()).toContain('Today');
    expect(wrapper.text()).toContain('History');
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
    expect(wrapper.findAll('[data-testid="nav-item"]')).toHaveLength(4);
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
