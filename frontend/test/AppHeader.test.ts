import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import AppHeader from '../src/components/AppHeader.vue';

describe('AppHeader', () => {
  it('renders the app name', () => {
    const wrapper = mount(AppHeader);
    expect(wrapper.find('[data-testid="app-header-name"]').text()).toBe('Animal NutriTracker');
  });

  it('renders the language toggle', () => {
    const wrapper = mount(AppHeader);
    expect(wrapper.findAll('[data-testid="language-toggle-button"]')).toHaveLength(2);
  });
});
