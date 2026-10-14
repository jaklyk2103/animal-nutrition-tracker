import { describe, it, expect, afterEach } from 'vitest';
import { mount } from '@vue/test-utils';
import LanguageToggle from '../src/components/LanguageToggle.vue';
import { setLanguage, strings } from '../src/strings';

describe('LanguageToggle', () => {
  afterEach(() => {
    setLanguage('en');
  });

  it('renders EN and PL buttons, with EN highlighted by default', () => {
    const wrapper = mount(LanguageToggle);
    const buttons = wrapper.findAll('[data-testid="language-toggle-button"]');
    expect(buttons).toHaveLength(2);
    expect(buttons[0].text()).toBe('EN');
    expect(buttons[1].text()).toBe('PL');
    expect(buttons[0].classes()).toContain('bg-indigo-600');
    expect(buttons[1].classes()).not.toContain('bg-indigo-600');
  });

  it('clicking PL switches the active language and highlight', async () => {
    const wrapper = mount(LanguageToggle);
    const buttons = wrapper.findAll('[data-testid="language-toggle-button"]');
    await buttons[1].trigger('click');

    expect(buttons[0].classes()).not.toContain('bg-indigo-600');
    expect(buttons[1].classes()).toContain('bg-indigo-600');
  });

  it('clicking a button calls setLanguage with the correct language, reflected in strings', async () => {
    const wrapper = mount(LanguageToggle);
    const buttons = wrapper.findAll('[data-testid="language-toggle-button"]');
    await buttons[1].trigger('click');

    expect(strings.nav.today).toBe('Dzisiaj');
  });
});
