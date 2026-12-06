import { describe, it, expect, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import EntryComposer from '../src/components/EntryComposer.vue';

function mountComposer(props: Record<string, unknown> = {}) {
  return mount(EntryComposer, { props: { labelOptionsByType: { FOOD: ['Dry food'], DRINK: [] }, ...props } });
}

describe('EntryComposer', () => {
  it('opens on a picker with food and drink kinds, then toilet kinds', () => {
    const wrapper = mountComposer();
    expect(wrapper.find('[role="dialog"]').attributes('aria-label')).toBe('What happened?');
    const nutrition = wrapper.find('[data-testid="kind-group-nutrition"]');
    expect(nutrition.findAll('button').map((b) => b.text())).toEqual(['Prepared food', 'Prepared drink', 'Ate or drank', 'Snack']);
    const toilet = wrapper.find('[data-testid="kind-group-toilet"]');
    expect(toilet.findAll('button').map((b) => b.text())).toEqual(['Pee', 'Poop'])
    const other = wrapper.find('[data-testid="kind-group-other"]');
    expect(other.findAll('button').map((b) => b.text())).toEqual(['Vomiting'])
    const order = wrapper.findAll('section').map((s) => s.attributes('data-testid'));
    expect(order).toEqual(['kind-group-nutrition', 'kind-group-toilet', 'kind-group-other']);
    expect(wrapper.find('form').exists()).toBe(false);
  });

  it.each([
    ['prepared-drink', 'Prepared drink', 'Log prepared drink'],
    ['ate', 'Ate or drank', 'Log eaten'],
    ['snack', 'Snack', 'Log snack'],
    ['pee', 'Pee', 'Log pee'],
    ['poop', 'Poop', 'Log poop'],
    ['vomit', 'Vomiting', 'Log vomiting'],
  ])('shows the %s form after its tile is tapped', async (id, title, submitLabel) => {
    const wrapper = mountComposer();
    await wrapper.find(`[data-testid="kind-${id}"]`).trigger('click');
    expect(wrapper.find('[data-testid="entry-kind-picker"]').exists()).toBe(false);
    expect(wrapper.find('[role="dialog"]').attributes('aria-label')).toBe(title);
    expect(wrapper.find('[data-testid="submit-button"]').text()).toBe(submitLabel);
  });

  describe('prepared food', () => {
    async function openFoodTypes(wrapper = mountComposer()) {
      await wrapper.find('[data-testid="kind-prepared-food"]').trigger('click');
      return wrapper;
    }

    it('asks for the type before showing a form', async () => {
      const wrapper = await openFoodTypes();
      expect(wrapper.find('form').exists()).toBe(false);
      expect(wrapper.find('[role="dialog"]').attributes('aria-label')).toBe('Prepared food');
      expect(wrapper.find('[data-testid="food-type-picker"]').findAll('button').map((b) => b.text())).toEqual([
        expect.stringContaining('Dry food'),
        expect.stringContaining('Wet food'),
        expect.stringContaining('Mix'),
      ]);
    });

    it.each([
      ['dry', 'Dry food', 'Log dry food'],
      ['wet', 'Wet food', 'Log wet food'],
      ['mix', 'Mix', 'Log mix'],
    ])('shows the %s form after its type is tapped', async (type, title, submitLabel) => {
      const wrapper = await openFoodTypes();
      await wrapper.find(`[data-testid="food-type-${type}"]`).trigger('click');
      expect(wrapper.find('[data-testid="food-type-picker"]').exists()).toBe(false);
      expect(wrapper.find('[role="dialog"]').attributes('aria-label')).toBe(title);
      expect(wrapper.find('[data-testid="submit-button"]').text()).toBe(submitLabel);
    });

    it('goes back from the form to the types, and from the types to the kinds', async () => {
      const wrapper = await openFoodTypes();
      await wrapper.find('[data-testid="food-type-mix"]').trigger('click');
      await wrapper.find('[data-testid="bottom-sheet-back"]').trigger('click');
      expect(wrapper.find('[data-testid="food-type-picker"]').exists()).toBe(true);
      expect(wrapper.find('form').exists()).toBe(false);
      await wrapper.find('[data-testid="bottom-sheet-back"]').trigger('click');
      expect(wrapper.find('[data-testid="entry-kind-picker"]').exists()).toBe(true);
    });

    it('submits a dry entry from the composer', async () => {
      const onSubmit = vi.fn();
      const wrapper = mountComposer({ onSubmit });
      await openFoodTypes(wrapper);
      await wrapper.find('[data-testid="food-type-dry"]').trigger('click');
      await wrapper.find('[data-testid="amount-input"]').setValue('45');
      await wrapper.find('form').trigger('submit.prevent');
      expect(onSubmit).toHaveBeenCalledWith('prepared', {
        type: 'FOOD',
        description: 'dry',
        timestamp: expect.any(String),
        grossWeightGrams: 45,
      });
    });
  });

  it('does not save pee on tap: the form with the time is shown first', async () => {
    const wrapper = mountComposer();
    await wrapper.find('[data-testid="kind-pee"]').trigger('click');
    expect(wrapper.find('form').exists()).toBe(true);
    expect(wrapper.find('[data-testid="time-chip"]').exists()).toBe(true);
  });

  it('goes back to the picker from a form', async () => {
    const wrapper = mountComposer();
    expect(wrapper.find('[data-testid="bottom-sheet-back"]').exists()).toBe(false);
    await wrapper.find('[data-testid="kind-snack"]').trigger('click');
    await wrapper.find('[data-testid="bottom-sheet-back"]').trigger('click');
    expect(wrapper.find('[data-testid="entry-kind-picker"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="bottom-sheet-back"]').exists()).toBe(false);
  });

  it('forwards the form submission to its parent', async () => {
    const onSubmit = vi.fn();
    const wrapper = mountComposer({ onSubmit });
    await wrapper.find('[data-testid="kind-poop"]').trigger('click');
    await wrapper.find('form').trigger('submit.prevent');
    expect(onSubmit).toHaveBeenCalledWith('excreted', { type: 'POOP', description: '', timestamp: expect.any(String) });
  });

  it('submits vomiting as a bare excreted event', async () => {
    const onSubmit = vi.fn();
    const wrapper = mountComposer({ onSubmit });
    await wrapper.find('[data-testid="kind-vomit"]').trigger('click');
    await wrapper.find('form').trigger('submit.prevent');
    expect(onSubmit).toHaveBeenCalledWith('excreted', { type: 'VOMIT', description: '', timestamp: expect.any(String) });
  });

  it('hands the label options to the form', async () => {
    const wrapper = mountComposer();
    await wrapper.find('[data-testid="kind-ate"]').trigger('click');
    expect(wrapper.findAll('[data-testid="item-chip"]').map((c) => c.text())).toEqual(['Dry food']);
  });

  it('closes on Escape, and Escape in the time picker closes only the picker', async () => {
    const wrapper = mount(EntryComposer, { attachTo: document.body });
    await wrapper.find('[data-testid="kind-pee"]').trigger('click');
    await wrapper.find('[data-testid="time-chip"]').trigger('click');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted('close')).toBeUndefined();
    expect(wrapper.find('[data-testid="time-input"]').exists()).toBe(false);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(wrapper.emitted('close')).toHaveLength(1);
    wrapper.unmount();
  });
});
