import { describe, it, expect, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import AppHeader from '../src/components/AppHeader.vue';

const push = vi.fn();
vi.mock('vue-router', () => ({ useRouter: () => ({ push }) }));

const logout = vi.fn();
vi.mock('../src/auth/session', () => ({ logout: (...args: unknown[]) => logout(...args) }));

describe('AppHeader', () => {
  it('renders the app name', () => {
    const wrapper = mount(AppHeader);
    expect(wrapper.find('[data-testid="app-header-name"]').text()).toBe('Animal NutriTracker');
  });

  it('renders the language toggle', () => {
    const wrapper = mount(AppHeader);
    expect(wrapper.findAll('[data-testid="language-toggle-button"]')).toHaveLength(2);
  });

  it('logs out and navigates to login when the logout button is clicked', async () => {
    const wrapper = mount(AppHeader);
    await wrapper.find('[data-testid="logout-button"]').trigger('click');
    expect(logout).toHaveBeenCalled();
    expect(push).toHaveBeenCalledWith({ name: 'login' });
  });
});
