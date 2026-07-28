import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import EntryForm from '../src/components/EntryForm.vue';

describe('EntryForm', () => {
  it('renders a free-text description input by default', () => {
    const wrapper = mount(EntryForm, { props: { label: 'Food prepared' } });
    expect(wrapper.find('[data-testid="description-input"]').element.tagName).toBe('INPUT');
  });

  it('renders a select populated from labelOptions when descriptionMode is select', () => {
    const wrapper = mount(EntryForm, {
      props: { label: 'Food consumed', descriptionMode: 'select', labelOptions: ['Dry food', 'Wet food'] },
    });
    const select = wrapper.find('[data-testid="description-input"]');
    expect(select.element.tagName).toBe('SELECT');
    const options = wrapper.findAll('option').map((o) => o.text());
    expect(options).toContain('Dry food');
    expect(options).toContain('Wet food');
  });

  it('shows the contextLabel when provided', () => {
    const wrapper = mount(EntryForm, {
      props: { label: 'Food consumed', contextLabel: 'Most recent: Dry food (50g)' },
    });
    expect(wrapper.text()).toContain('Most recent: Dry food (50g)');
  });

  it('emits submit with nettoWeightGrams by default, then clears inputs', async () => {
    const wrapper = mount(EntryForm, { props: { label: 'Food prepared' } });
    await wrapper.find('[data-testid="description-input"]').setValue('Dry food');
    await wrapper.find('[data-testid="amount-input"]').setValue('50');
    await wrapper.find('form').trigger('submit');

    expect(wrapper.emitted('submit')).toEqual([[{ description: 'Dry food', nettoWeightGrams: 50 }]]);
    expect((wrapper.find('[data-testid="description-input"]').element as HTMLInputElement).value).toBe('');
    expect((wrapper.find('[data-testid="amount-input"]').element as HTMLInputElement).value).toBe('');
  });

  it('emits submit with grossWeightGrams when weighing mode is switched to brutto', async () => {
    const wrapper = mount(EntryForm, { props: { label: 'Food prepared' } });
    await wrapper.find('[data-testid="description-input"]').setValue('Dry food');
    await wrapper.find('[data-testid="weigh-mode-select"]').setValue('brutto');
    await wrapper.find('[data-testid="amount-input"]').setValue('250');
    await wrapper.find('form').trigger('submit');

    expect(wrapper.emitted('submit')).toEqual([[{ description: 'Dry food', grossWeightGrams: 250 }]]);
  });

  it('does not emit submit when description is empty', async () => {
    const wrapper = mount(EntryForm, { props: { label: 'Food prepared' } });
    await wrapper.find('[data-testid="amount-input"]').setValue('50');
    await wrapper.find('form').trigger('submit');
    expect(wrapper.emitted('submit')).toBeUndefined();
  });

  it('does not emit submit when amount is empty or non-positive', async () => {
    const wrapper = mount(EntryForm, { props: { label: 'Food prepared' } });
    await wrapper.find('[data-testid="description-input"]').setValue('Dry food');
    await wrapper.find('form').trigger('submit');
    expect(wrapper.emitted('submit')).toBeUndefined();
  });
});
