import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import EntryForm from '../src/components/EntryForm.vue';

describe('EntryForm', () => {
  it('renders a description field when withDescription is true', () => {
    const wrapper = mount(EntryForm, { props: { label: 'Food prepared', withDescription: true } });
    expect(wrapper.find('[data-testid="description-input"]').exists()).toBe(true);
  });

  it('does not render a description field when withDescription is false', () => {
    const wrapper = mount(EntryForm, { props: { label: 'Food eaten', withDescription: false } });
    expect(wrapper.find('[data-testid="description-input"]').exists()).toBe(false);
  });

  it('shows the contextLabel when provided and withDescription is false', () => {
    const wrapper = mount(EntryForm, {
      props: { label: 'Food eaten', withDescription: false, contextLabel: 'Most recent: Chicken pate' },
    });
    expect(wrapper.text()).toContain('Most recent: Chicken pate');
  });

  it('emits submit with description and amountGrams, then clears inputs', async () => {
    const wrapper = mount(EntryForm, { props: { label: 'Food prepared', withDescription: true } });
    await wrapper.find('[data-testid="description-input"]').setValue('Chicken pate');
    await wrapper.find('[data-testid="amount-input"]').setValue('50');
    await wrapper.find('form').trigger('submit');

    expect(wrapper.emitted('submit')).toEqual([[{ description: 'Chicken pate', amountGrams: 50 }]]);
    expect((wrapper.find('[data-testid="description-input"]').element as HTMLInputElement).value).toBe('');
    expect((wrapper.find('[data-testid="amount-input"]').element as HTMLInputElement).value).toBe('');
  });

  it('emits submit with only amountGrams when withDescription is false', async () => {
    const wrapper = mount(EntryForm, { props: { label: 'Food eaten', withDescription: false } });
    await wrapper.find('[data-testid="amount-input"]').setValue('30');
    await wrapper.find('form').trigger('submit');

    expect(wrapper.emitted('submit')).toEqual([[{ amountGrams: 30 }]]);
  });

  it('does not emit submit when amount is empty', async () => {
    const wrapper = mount(EntryForm, { props: { label: 'Food eaten', withDescription: false } });
    await wrapper.find('form').trigger('submit');
    expect(wrapper.emitted('submit')).toBeUndefined();
  });
});
