import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import EntryForm from '../src/components/EntryForm.vue';

describe('EntryForm', () => {
  it('renders a free-text description input for role=prepared', () => {
    const wrapper = mount(EntryForm, { props: { role: 'prepared' } });
    expect(wrapper.find('[data-testid="description-input"]').element.tagName).toBe('INPUT');
  });

  it('renders a select for role=consumed, filtered by the selected type', async () => {
    const wrapper = mount(EntryForm, {
      props: {
        role: 'consumed',
        labelOptionsByType: { FOOD: ['Dry food', 'Wet food'], DRINK: ['Water'] },
      },
    });
    let options = wrapper.findAll('[data-testid="description-input"] option').map((o) => o.text());
    expect(options).toContain('Dry food');
    expect(options).not.toContain('Water');

    await wrapper.find('[data-testid="type-select"]').setValue('DRINK');
    options = wrapper.findAll('[data-testid="description-input"] option').map((o) => o.text());
    expect(options).toContain('Water');
    expect(options).not.toContain('Dry food');
  });

  it('clears the description when switching type invalidates the current selection', async () => {
    const wrapper = mount(EntryForm, {
      props: {
        role: 'consumed',
        labelOptionsByType: { FOOD: ['Dry food'], DRINK: ['Water'] },
      },
    });
    await wrapper.find('[data-testid="description-input"]').setValue('Dry food');
    await wrapper.find('[data-testid="type-select"]').setValue('DRINK');
    expect((wrapper.find('[data-testid="description-input"]').element as HTMLSelectElement).value).toBe('');
  });

  it('shows the context hint for the currently selected type', async () => {
    const wrapper = mount(EntryForm, {
      props: {
        role: 'consumed',
        labelOptionsByType: { FOOD: ['Dry food'], DRINK: ['Water'] },
        contextHintByType: { FOOD: 'Most recent: Dry food (gross 250g)', DRINK: 'Most recent: Water (100g)' },
      },
    });
    expect(wrapper.text()).toContain('Most recent: Dry food (gross 250g)');
    await wrapper.find('[data-testid="type-select"]').setValue('DRINK');
    expect(wrapper.text()).toContain('Most recent: Water (100g)');
  });

  it('defaults to gross-weight mode (checkbox checked) and emits grossWeightGrams', async () => {
    const wrapper = mount(EntryForm, { props: { role: 'prepared' } });
    expect((wrapper.find('[data-testid="gross-checkbox"]').element as HTMLInputElement).checked).toBe(true);

    await wrapper.find('[data-testid="description-input"]').setValue('Dry food');
    await wrapper.find('[data-testid="amount-input"]').setValue('250');
    await wrapper.find('form').trigger('submit');

    expect(wrapper.emitted('submit')).toEqual([
      [{ type: 'FOOD', description: 'Dry food', grossWeightGrams: 250 }],
    ]);
  });

  it('emits nettoWeightGrams when the checkbox is unchecked', async () => {
    const wrapper = mount(EntryForm, { props: { role: 'prepared' } });
    await wrapper.find('[data-testid="gross-checkbox"]').setValue(false);
    await wrapper.find('[data-testid="description-input"]').setValue('Dry food');
    await wrapper.find('[data-testid="amount-input"]').setValue('30');
    await wrapper.find('form').trigger('submit');

    expect(wrapper.emitted('submit')).toEqual([
      [{ type: 'FOOD', description: 'Dry food', nettoWeightGrams: 30 }],
    ]);
  });

  it('includes the selected type in the emitted payload', async () => {
    const wrapper = mount(EntryForm, { props: { role: 'prepared' } });
    await wrapper.find('[data-testid="type-select"]').setValue('DRINK');
    await wrapper.find('[data-testid="description-input"]').setValue('Water');
    await wrapper.find('[data-testid="amount-input"]').setValue('100');
    await wrapper.find('form').trigger('submit');

    expect(wrapper.emitted('submit')?.[0]).toEqual([
      { type: 'DRINK', description: 'Water', grossWeightGrams: 100 },
    ]);
  });

  it('clears description and amount but keeps type and checkbox state after submit', async () => {
    const wrapper = mount(EntryForm, { props: { role: 'prepared' } });
    await wrapper.find('[data-testid="type-select"]').setValue('DRINK');
    await wrapper.find('[data-testid="description-input"]').setValue('Water');
    await wrapper.find('[data-testid="amount-input"]').setValue('100');
    await wrapper.find('form').trigger('submit');

    expect((wrapper.find('[data-testid="description-input"]').element as HTMLInputElement).value).toBe('');
    expect((wrapper.find('[data-testid="amount-input"]').element as HTMLInputElement).value).toBe('');
    expect((wrapper.find('[data-testid="type-select"]').element as HTMLSelectElement).value).toBe('DRINK');
    expect((wrapper.find('[data-testid="gross-checkbox"]').element as HTMLInputElement).checked).toBe(true);
  });

  it('does not emit when description or amount is missing', async () => {
    const wrapper = mount(EntryForm, { props: { role: 'prepared' } });
    await wrapper.find('[data-testid="amount-input"]').setValue('50');
    await wrapper.find('form').trigger('submit');
    expect(wrapper.emitted('submit')).toBeUndefined();
  });
});
