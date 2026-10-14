import { describe, it, expect, afterEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import EntryFormTabs from '../src/components/EntryFormTabs.vue';
import { setLanguage } from '../src/strings';

describe('EntryFormTabs', () => {
  afterEach(() => {
    setLanguage('en');
  });

  it('shows the Prepared form by default, with Consumed hidden', () => {
    const wrapper = mount(EntryFormTabs);
    const tabs = wrapper.findAll('[data-testid="entry-form-tab"]');
    expect(tabs).toHaveLength(2);
    expect(tabs[0].text()).toBe('Prepared');
    expect(tabs[1].text()).toBe('Consumed');
    expect(tabs[0].attributes('aria-selected')).toBe('true');
    expect(tabs[1].attributes('aria-selected')).toBe('false');

    expect(wrapper.find('[data-testid="prepared-panel"]').isVisible()).toBe(true);
    expect(wrapper.find('[data-testid="consumed-panel"]').isVisible()).toBe(false);
  });

  it('switches to the Consumed form when its tab is clicked', async () => {
    const wrapper = mount(EntryFormTabs);
    const tabs = wrapper.findAll('[data-testid="entry-form-tab"]');
    await tabs[1].trigger('click');

    expect(wrapper.find('[data-testid="prepared-panel"]').isVisible()).toBe(false);
    expect(wrapper.find('[data-testid="consumed-panel"]').isVisible()).toBe(true);
    expect(tabs[0].attributes('aria-selected')).toBe('false');
    expect(tabs[1].attributes('aria-selected')).toBe('true');
  });

  it('emits submit with role "prepared" when the Prepared form is submitted', async () => {
    const wrapper = mount(EntryFormTabs);
    const preparedPanel = wrapper.find('[data-testid="prepared-panel"]');
    await preparedPanel.find('[data-testid="description-input"]').setValue('Dry food');
    await preparedPanel.find('[data-testid="amount-input"]').setValue('50');
    await preparedPanel.find('[data-testid="time-input"]').setValue('08:00');
    await preparedPanel.find('form').trigger('submit.prevent');

    expect(wrapper.emitted('submit')).toBeTruthy();
    const [role, payload] = wrapper.emitted('submit')![0];
    expect(role).toBe('prepared');
    expect(payload).toMatchObject({ description: 'Dry food' });
  });

  it('emits submit with role "consumed" when the Consumed form is submitted', async () => {
    const wrapper = mount(EntryFormTabs, {
      props: { labelOptionsByType: { FOOD: ['Dry food'], DRINK: [] } },
    });
    const tabs = wrapper.findAll('[data-testid="entry-form-tab"]');
    await tabs[1].trigger('click');

    const consumedPanel = wrapper.find('[data-testid="consumed-panel"]');
    await consumedPanel.find('[data-testid="description-input"]').setValue('Dry food');
    await consumedPanel.find('[data-testid="amount-input"]').setValue('30');
    await consumedPanel.find('[data-testid="time-input"]').setValue('09:00');
    await consumedPanel.find('form').trigger('submit.prevent');

    expect(wrapper.emitted('submit')).toBeTruthy();
    const [role, payload] = wrapper.emitted('submit')![0];
    expect(role).toBe('consumed');
    expect(payload).toMatchObject({ description: 'Dry food' });
  });

  it('preserves a draft in the Prepared form when switching tabs and back', async () => {
    const wrapper = mount(EntryFormTabs);
    const preparedPanel = wrapper.find('[data-testid="prepared-panel"]');
    await preparedPanel.find('[data-testid="description-input"]').setValue('Wet food draft');

    const tabs = wrapper.findAll('[data-testid="entry-form-tab"]');
    await tabs[1].trigger('click');
    await tabs[0].trigger('click');

    expect((wrapper.find('[data-testid="prepared-panel"] [data-testid="description-input"]').element as HTMLInputElement).value).toBe(
      'Wet food draft'
    );
  });

  it('forwards preparedStatus and consumedStatus to their respective forms', () => {
    const wrapper = mount(EntryFormTabs, {
      props: { preparedStatus: 'success', consumedStatus: 'error' },
    });

    expect(wrapper.find('[data-testid="prepared-panel"] [data-testid="status-success"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="consumed-panel"] [data-testid="status-error"]').exists()).toBe(true);
  });

  it('re-renders tab labels in Polish after switching language', async () => {
    const wrapper = mount(EntryFormTabs);

    setLanguage('pl');
    await nextTick();

    const tabs = wrapper.findAll('[data-testid="entry-form-tab"]');
    expect(tabs[0].text()).toBe('Przygotowane');
    expect(tabs[1].text()).toBe('Spożyte');
  });
});
