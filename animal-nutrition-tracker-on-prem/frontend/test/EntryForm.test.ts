import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import EntryForm from '../src/components/EntryForm.vue';

const FAKE_NOW = new Date(2026, 6, 29, 14, 32);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(FAKE_NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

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

  it('defaults the time input to the current local time', () => {
    const wrapper = mount(EntryForm, { props: { role: 'prepared' } });
    expect((wrapper.find('[data-testid="time-input"]').element as HTMLInputElement).value).toBe('14:32');
  });

  it('defaults to gross-weight mode (checkbox checked) and emits grossWeightGrams with a timestamp', async () => {
    const wrapper = mount(EntryForm, { props: { role: 'prepared' } });
    expect((wrapper.find('[data-testid="gross-checkbox"]').element as HTMLInputElement).checked).toBe(true);

    await wrapper.find('[data-testid="description-input"]').setValue('Dry food');
    await wrapper.find('[data-testid="amount-input"]').setValue('250');
    await wrapper.find('form').trigger('submit');

    expect(wrapper.emitted('submit')).toEqual([
      [{ type: 'FOOD', description: 'Dry food', timestamp: FAKE_NOW.toISOString(), grossWeightGrams: 250 }],
    ]);
  });

  it('emits nettoWeightGrams when the checkbox is unchecked', async () => {
    const wrapper = mount(EntryForm, { props: { role: 'prepared' } });
    await wrapper.find('[data-testid="gross-checkbox"]').setValue(false);
    await wrapper.find('[data-testid="description-input"]').setValue('Dry food');
    await wrapper.find('[data-testid="amount-input"]').setValue('30');
    await wrapper.find('form').trigger('submit');

    expect(wrapper.emitted('submit')).toEqual([
      [{ type: 'FOOD', description: 'Dry food', timestamp: FAKE_NOW.toISOString(), nettoWeightGrams: 30 }],
    ]);
  });

  it('includes the selected type and an overridden time in the emitted payload', async () => {
    const wrapper = mount(EntryForm, { props: { role: 'prepared' } });
    await wrapper.find('[data-testid="type-select"]').setValue('DRINK');
    await wrapper.find('[data-testid="description-input"]').setValue('Water');
    await wrapper.find('[data-testid="amount-input"]').setValue('100');
    await wrapper.find('[data-testid="time-input"]').setValue('08:00');
    await wrapper.find('form').trigger('submit');

    const expectedTimestamp = new Date(2026, 6, 29, 8, 0).toISOString();
    expect(wrapper.emitted('submit')?.[0]).toEqual([
      { type: 'DRINK', description: 'Water', timestamp: expectedTimestamp, grossWeightGrams: 100 },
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

  it('resets the time input to a fresh current time after submit, discarding a manual override', async () => {
    const wrapper = mount(EntryForm, { props: { role: 'prepared' } });
    await wrapper.find('[data-testid="time-input"]').setValue('09:15');
    await wrapper.find('[data-testid="description-input"]').setValue('Dry food');
    await wrapper.find('[data-testid="amount-input"]').setValue('50');

    vi.setSystemTime(new Date(2026, 6, 29, 16, 0));
    await wrapper.find('form').trigger('submit');

    expect(wrapper.emitted('submit')?.[0]).toEqual([
      {
        type: 'FOOD',
        description: 'Dry food',
        timestamp: new Date(2026, 6, 29, 9, 15).toISOString(),
        grossWeightGrams: 50,
      },
    ]);
    expect((wrapper.find('[data-testid="time-input"]').element as HTMLInputElement).value).toBe('16:00');
  });

  it('does not emit when description or amount is missing', async () => {
    const wrapper = mount(EntryForm, { props: { role: 'prepared' } });
    await wrapper.find('[data-testid="amount-input"]').setValue('50');
    await wrapper.find('form').trigger('submit');
    expect(wrapper.emitted('submit')).toBeUndefined();
  });

  it('shows no status indicator by default', () => {
    const wrapper = mount(EntryForm, { props: { role: 'prepared' } });
    expect(wrapper.find('[data-testid="submit-status"]').exists()).toBe(false);
  });

  it('shows a spinner when status is pending', () => {
    const wrapper = mount(EntryForm, { props: { role: 'prepared', status: 'pending' } });
    expect(wrapper.find('[data-testid="status-spinner"]').exists()).toBe(true);
  });

  it('shows a green check icon when status is success', () => {
    const wrapper = mount(EntryForm, { props: { role: 'prepared', status: 'success' } });
    expect(wrapper.find('[data-testid="status-success"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="status-success"]').classes()).toContain('text-green-600');
  });

  it('shows a red cross icon when status is error', () => {
    const wrapper = mount(EntryForm, { props: { role: 'prepared', status: 'error' } });
    expect(wrapper.find('[data-testid="status-error"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="status-error"]').classes()).toContain('text-red-600');
  });

  it('does not offer the snack type when role=prepared', () => {
    const wrapper = mount(EntryForm, { props: { role: 'prepared' } });
    const options = wrapper
      .findAll('[data-testid="type-select"] option')
      .map((o) => (o.element as HTMLOptionElement).value);
    expect(options).not.toContain('SNACK');
  });

  it('offers the snack type when role=consumed', () => {
    const wrapper = mount(EntryForm, { props: { role: 'consumed' } });
    const options = wrapper
      .findAll('[data-testid="type-select"] option')
      .map((o) => (o.element as HTMLOptionElement).value);
    expect(options).toContain('SNACK');
  });

  describe('snack mode', () => {
    it('hides the gross checkbox and weight input, showing a snack select and piece-count input instead', async () => {
      const wrapper = mount(EntryForm, { props: { role: 'consumed' } });
      await wrapper.find('[data-testid="type-select"]').setValue('SNACK');

      expect(wrapper.find('[data-testid="gross-checkbox"]').exists()).toBe(false);
      expect(wrapper.find('[data-testid="amount-input"]').exists()).toBe(false);
      expect(wrapper.find('[data-testid="description-input"]').element.tagName).toBe('SELECT');
      expect(wrapper.find('[data-testid="piece-count-input"]').exists()).toBe(true);
    });

    it('populates the description select from the hardcoded snack catalog', async () => {
      const wrapper = mount(EntryForm, { props: { role: 'consumed' } });
      await wrapper.find('[data-testid="type-select"]').setValue('SNACK');

      const options = wrapper.findAll('[data-testid="description-input"] option').map((o) => o.text());
      expect(options).toEqual(expect.arrayContaining(['wątrobka', 'perliczka', 'dentabite']));
    });

    it('shows a live-computed kcal preview based on the selected snack and piece count', async () => {
      const wrapper = mount(EntryForm, { props: { role: 'consumed' } });
      await wrapper.find('[data-testid="type-select"]').setValue('SNACK');
      await wrapper.find('[data-testid="description-input"]').setValue('wątrobka');
      await wrapper.find('[data-testid="piece-count-input"]').setValue('2');

      expect(wrapper.find('[data-testid="kcal-preview"]').text()).toContain('12');
    });

    it('emits a pieceCount payload, supporting fractional values, with no weight fields', async () => {
      const wrapper = mount(EntryForm, { props: { role: 'consumed' } });
      await wrapper.find('[data-testid="type-select"]').setValue('SNACK');
      await wrapper.find('[data-testid="description-input"]').setValue('dentabite');
      await wrapper.find('[data-testid="piece-count-input"]').setValue('0.5');
      await wrapper.find('form').trigger('submit');

      expect(wrapper.emitted('submit')).toEqual([
        [{ type: 'SNACK', description: 'dentabite', timestamp: FAKE_NOW.toISOString(), pieceCount: 0.5 }],
      ]);
    });

    it('does not emit when a snack entry has no pieceCount', async () => {
      const wrapper = mount(EntryForm, { props: { role: 'consumed' } });
      await wrapper.find('[data-testid="type-select"]').setValue('SNACK');
      await wrapper.find('[data-testid="description-input"]').setValue('dentabite');
      await wrapper.find('form').trigger('submit');

      expect(wrapper.emitted('submit')).toBeUndefined();
    });

    it('shows the gross checkbox and weight input again after switching back to Food', async () => {
      const wrapper = mount(EntryForm, { props: { role: 'consumed' } });
      await wrapper.find('[data-testid="type-select"]').setValue('SNACK');
      await wrapper.find('[data-testid="type-select"]').setValue('FOOD');

      expect(wrapper.find('[data-testid="gross-checkbox"]').exists()).toBe(true);
      expect(wrapper.find('[data-testid="amount-input"]').exists()).toBe(true);
      expect(wrapper.find('[data-testid="piece-count-input"]').exists()).toBe(false);
    });
  });
});
