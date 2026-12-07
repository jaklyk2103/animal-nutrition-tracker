import { describe, it, expect, vi, afterEach } from 'vitest';
import { mount } from '@vue/test-utils';
import EntryForm, { type SubmitPayload } from '../src/components/EntryForm.vue';
import type { Role } from '../src/api/client';
import type { KindId } from '../src/entryKinds';

const labelOptionsByType = { FOOD: ['Dry food'], DRINK: ['Water'] };

function mountForm(kind: KindId, props: Record<string, unknown> = {}) {
  return mount(EntryForm, { props: { kind, labelOptionsByType, ...props } });
}

function lastSubmit(wrapper: ReturnType<typeof mountForm>): [Role, SubmitPayload] {
  const events = wrapper.emitted('submit') as Array<[Role, SubmitPayload]>;
  return events[events.length - 1];
}

async function chip(wrapper: ReturnType<typeof mountForm>, label: string) {
  await wrapper.findAll('[data-testid="item-chip"]').find((c) => c.text() === label)!.trigger('click');
}

async function setTimeVia(wrapper: ReturnType<typeof mountForm>, time: string) {
  await wrapper.find('[data-testid="time-chip"]').trigger('click');
  await wrapper.findComponent({ name: 'TimeSheet' }).find('[data-testid="time-input"]').setValue(time);
  await wrapper.findComponent({ name: 'TimeSheet' }).find('[data-testid="time-confirm"]').trigger('click');
}

function hhmm(timestamp: string): string {
  const d = new Date(timestamp);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

describe('EntryForm', () => {
  afterEach(() => vi.useRealTimers());

  describe('prepared food', () => {
    it.each([
      ['dry', 'dry'],
      ['wet', 'wet'],
    ] as const)('logs %s food under its type, with no label to type', async (foodType, description) => {
      const wrapper = mountForm('prepared-food', { foodType });
      expect(wrapper.find('[data-testid="description-input"]').exists()).toBe(false);
      await wrapper.find('[data-testid="amount-input"]').setValue('212');
      await wrapper.find('form').trigger('submit.prevent');
      expect(lastSubmit(wrapper)).toEqual([
        'prepared',
        { type: 'FOOD', description, timestamp: expect.any(String), grossWeightGrams: 212 },
      ]);
    });

    it('asks for the total weight with the bowl, and for the food alone once the box is unticked', async () => {
      const wrapper = mountForm('prepared-food', { foodType: 'wet' });
      const checkbox = wrapper.find('[data-testid="gross-checkbox"]');
      expect((checkbox.element as HTMLInputElement).checked).toBe(true);
      expect(wrapper.text()).toContain('Weighed with the bowl');
      expect(wrapper.text()).toContain('Total weight with the bowl');
      expect(wrapper.find('[data-testid="bowl-hint"]').text()).toContain('work out how much was eaten');

      await checkbox.setValue(false);
      expect(wrapper.text()).toContain('Food weight');
      expect(wrapper.find('[data-testid="bowl-hint"]').text()).toContain('cannot work out');
      await wrapper.find('[data-testid="amount-input"]').setValue('85');
      await wrapper.find('form').trigger('submit.prevent');
      expect(lastSubmit(wrapper)[1]).toEqual({ type: 'FOOD', description: 'wet', timestamp: expect.any(String), nettoWeightGrams: 85 });
    });

    it('labels the button after the food type', () => {
      expect(mountForm('prepared-food', { foodType: 'dry' }).find('[data-testid="submit-button"]').text()).toBe('Log dry food');
      expect(mountForm('prepared-food', { foodType: 'mix' }).find('[data-testid="submit-button"]').text()).toBe('Log mix');
    });
  });

  describe('prepared mix', () => {
    const amountOf = (wrapper: ReturnType<typeof mountForm>, part: string) =>
      wrapper.find(`[data-testid="mix-amount-${part}"]`);

    it('starts with wet and water switched on, and dry switched off', () => {
      const wrapper = mountForm('prepared-food', { foodType: 'mix' });
      expect(wrapper.find('[data-testid="mix-part-dry"]').exists()).toBe(false);
      expect(wrapper.find('[data-testid="mix-part-wet"]').exists()).toBe(true);
      expect(wrapper.find('[data-testid="mix-part-water"]').exists()).toBe(true);
      expect(wrapper.find('[data-testid="amount-input"]').exists()).toBe(false);
    });

    it('logs the total with the bowl as gross weight and the parts as the label', async () => {
      const wrapper = mountForm('prepared-food', { foodType: 'mix', mixNumber: 3 });
      await wrapper.find('[data-testid="mix-part-toggle-dry"]').trigger('click');
      await amountOf(wrapper, 'dry').setValue('30');
      await amountOf(wrapper, 'wet').setValue('50');
      await amountOf(wrapper, 'water').setValue('40');
      expect(wrapper.find('[data-testid="mix-food-total"]').text()).toBe('Food 120g');
      await wrapper.find('[data-testid="gross-total-input"]').setValue('182');
      expect(wrapper.find('[data-testid="mix-bowl-alone"]').text()).toContain('62g');
      await wrapper.find('form').trigger('submit.prevent');
      expect(lastSubmit(wrapper)).toEqual([
        'prepared',
        { type: 'FOOD', description: 'mix 3 50/40/30', timestamp: expect.any(String), grossWeightGrams: 182 },
      ]);
    });

    it('does not log until the total with the bowl is filled in and covers the food', async () => {
      const wrapper = mountForm('prepared-food', { foodType: 'mix' });
      await wrapper.find('[data-testid="mix-part-toggle-dry"]').trigger('click');
      const submit = wrapper.find('[data-testid="submit-button"]');
      await amountOf(wrapper, 'dry').setValue('30');
      await amountOf(wrapper, 'wet').setValue('50');
      expect(submit.attributes('disabled')).toBeDefined();
      await wrapper.find('[data-testid="gross-total-input"]').setValue('70');
      expect(wrapper.find('[data-testid="mix-total-error"]').text()).toContain('Less than the food alone (80g)');
      expect(submit.attributes('disabled')).toBeDefined();
      await wrapper.find('[data-testid="gross-total-input"]').setValue('142');
      expect(wrapper.find('[data-testid="mix-total-error"]').exists()).toBe(false);
      expect(submit.attributes('disabled')).toBeUndefined();
    });

    it('logs only the food, as netto weight, once the bowl box is unticked', async () => {
      const wrapper = mountForm('prepared-food', { foodType: 'mix' });
      await wrapper.find('[data-testid="mix-part-toggle-dry"]').trigger('click');
      await wrapper.find('[data-testid="gross-checkbox"]').setValue(false);
      expect(wrapper.find('[data-testid="gross-total-input"]').exists()).toBe(false);
      await amountOf(wrapper, 'dry').setValue('30');
      await amountOf(wrapper, 'wet').setValue('50');
      expect(wrapper.find('[data-testid="submit-button"]').attributes('disabled')).toBeUndefined();
      await wrapper.find('form').trigger('submit.prevent');
      expect(lastSubmit(wrapper)[1]).toEqual({
        type: 'FOOD',
        description: 'mix 50/0/30',
        timestamp: expect.any(String),
        nettoWeightGrams: 80,
      });
    });

    it('ignores a part that was switched off after an amount was typed', async () => {
      const wrapper = mountForm('prepared-food', { foodType: 'mix' });
      await wrapper.find('[data-testid="mix-part-toggle-dry"]').trigger('click');
      await wrapper.find('[data-testid="gross-checkbox"]').setValue(false);
      await amountOf(wrapper, 'dry').setValue('30');
      await amountOf(wrapper, 'wet').setValue('50');
      await wrapper.find('[data-testid="mix-part-toggle-wet"]').trigger('click');
      await wrapper.find('form').trigger('submit.prevent');
      expect(lastSubmit(wrapper)[1]).toMatchObject({ description: 'mix 0/0/30', nettoWeightGrams: 30 });
    });

    it('needs at least some food, and steps each part by one gram', async () => {
      const wrapper = mountForm('prepared-food', { foodType: 'mix' });
      await wrapper.find('[data-testid="mix-part-toggle-dry"]').trigger('click');
      await wrapper.find('[data-testid="gross-checkbox"]').setValue(false);
      const submit = wrapper.find('[data-testid="submit-button"]');
      expect(submit.attributes('disabled')).toBeDefined();
      await wrapper.find('[data-testid="mix-increase-dry"]').trigger('click');
      await wrapper.find('[data-testid="mix-increase-dry"]').trigger('click');
      expect((amountOf(wrapper, 'dry').element as HTMLInputElement).value).toBe('2');
      expect(submit.attributes('disabled')).toBeUndefined();
      await wrapper.find('[data-testid="mix-decrease-dry"]').trigger('click');
      await wrapper.find('[data-testid="mix-decrease-dry"]').trigger('click');
      await wrapper.find('[data-testid="mix-decrease-dry"]').trigger('click');
      expect((amountOf(wrapper, 'dry').element as HTMLInputElement).value).toBe('0');
      expect(submit.attributes('disabled')).toBeDefined();
    });

    it('moves to the next number on Enter instead of submitting', async () => {
      const wrapper = mount(EntryForm, { props: { kind: 'prepared-food', foodType: 'mix', labelOptionsByType }, attachTo: document.body });
      await wrapper.find('[data-testid="mix-part-toggle-dry"]').trigger('click');
      await amountOf(wrapper, 'dry').trigger('keydown', { key: 'Enter' });
      expect(document.activeElement).toBe(amountOf(wrapper, 'wet').element);
      await amountOf(wrapper, 'wet').trigger('keydown', { key: 'Enter' });
      expect(document.activeElement).toBe(amountOf(wrapper, 'water').element);
      await amountOf(wrapper, 'water').trigger('keydown', { key: 'Enter' });
      expect(document.activeElement).toBe(wrapper.find('[data-testid="gross-total-input"]').element);
      expect(wrapper.emitted('submit')).toBeUndefined();
      wrapper.unmount();
    });
  });

  describe('prepared drink', () => {
    it('logs netto weight once "Bowl + content" is switched off', async () => {
      const wrapper = mountForm('prepared-drink');
      await wrapper.find('[data-testid="description-input"]').setValue('Water');
      await wrapper.find('[data-testid="gross-checkbox"]').setValue(false);
      await wrapper.find('[data-testid="amount-input"]').setValue('150');
      await wrapper.find('form').trigger('submit.prevent');
      expect(lastSubmit(wrapper)[1]).toMatchObject({ type: 'DRINK', description: 'Water', nettoWeightGrams: 150 });
    });

    it('logs gross weight by default, under a typed label', async () => {
      const wrapper = mountForm('prepared-drink');
      await wrapper.find('[data-testid="description-input"]').setValue('Water');
      await wrapper.find('[data-testid="amount-input"]').setValue('80');
      await wrapper.find('form').trigger('submit.prevent');
      expect(lastSubmit(wrapper)[1]).toMatchObject({ type: 'DRINK', description: 'Water', grossWeightGrams: 80 });
    });

    it('shows no suggestion chips, only the free-text label', () => {
      const wrapper = mountForm('prepared-drink');
      expect(wrapper.find('[data-testid="item-chips"]').exists()).toBe(false);
      expect(wrapper.find('[data-testid="description-input"]').exists()).toBe(true);
    });
  });

  describe('ate or drank', () => {
    it('offers food and drink labels together and takes the type from the chosen one', async () => {
      const wrapper = mountForm('ate', { contextHintByType: { FOOD: 'Most recent prepared: Dry food (49g)', DRINK: '' } });
      expect(wrapper.findAll('[data-testid="item-chip"]').map((c) => c.text())).toEqual(['Dry food', 'Water']);
      expect(wrapper.find('[data-testid="context-hint"]').text()).toContain('Dry food (49g)');
      await chip(wrapper, 'Water');
      await wrapper.find('[data-testid="amount-input"]').setValue('120');
      await wrapper.find('form').trigger('submit.prevent');
      expect(lastSubmit(wrapper)).toEqual([
        'consumed',
        { type: 'DRINK', description: 'Water', timestamp: expect.any(String), grossWeightGrams: 120 },
      ]);
    });

    it('does not submit until something is chosen and an amount entered', async () => {
      const wrapper = mountForm('ate');
      const submit = wrapper.find('[data-testid="submit-button"]');
      expect(submit.attributes('disabled')).toBeDefined();
      await chip(wrapper, 'Dry food');
      expect(submit.attributes('disabled')).toBeDefined();
      await wrapper.find('[data-testid="amount-input"]').setValue('0');
      expect(submit.attributes('disabled')).toBeDefined();
      await wrapper.find('[data-testid="amount-input"]').setValue('30');
      expect(submit.attributes('disabled')).toBeUndefined();
      await wrapper.find('form').trigger('submit.prevent');
      expect(wrapper.emitted('submit')).toHaveLength(1);
    });
  });

  describe('ate food prepared with a type', () => {
    it('shows the stored labels in words but logs them as stored', async () => {
      const wrapper = mountForm('ate', { labelOptionsByType: { FOOD: ['dry', 'mix 50/40/30'], DRINK: [] } });
      expect(wrapper.findAll('[data-testid="item-chip"]').map((c) => c.text())).toEqual([
        'Dry food',
        'Mix (Dry 30 · Wet 50 · Water 40)',
      ]);
      await wrapper.findAll('[data-testid="item-chip"]')[1].trigger('click');
      await wrapper.find('[data-testid="amount-input"]').setValue('120');
      await wrapper.find('form').trigger('submit.prevent');
      expect(lastSubmit(wrapper)[1]).toMatchObject({ type: 'FOOD', description: 'mix 50/40/30' });
    });
  });

  describe('amount stepper', () => {
    it('steps by one gram and never goes below zero', async () => {
      const wrapper = mountForm('ate');
      const input = () => (wrapper.find('[data-testid="amount-input"]').element as HTMLInputElement).value;
      await wrapper.find('[data-testid="amount-increase"]').trigger('click');
      await wrapper.find('[data-testid="amount-increase"]').trigger('click');
      expect(input()).toBe('2');
      await wrapper.find('[data-testid="amount-decrease"]').trigger('click');
      await wrapper.find('[data-testid="amount-decrease"]').trigger('click');
      await wrapper.find('[data-testid="amount-decrease"]').trigger('click');
      expect(input()).toBe('0');
    });
  });

  describe('snack', () => {
    it('logs fractional pieces of a catalog snack and shows the calories', async () => {
      const wrapper = mountForm('snack');
      expect(wrapper.findAll('[data-testid="item-chip"]').map((c) => c.text())).toEqual(['wątrobka', 'perliczka', 'dentabite']);
      expect(wrapper.find('[data-testid="gross-checkbox"]').exists()).toBe(false);
      await chip(wrapper, 'dentabite');
      await wrapper.find('[data-testid="piece-count-input"]').setValue('0.75');
      expect(wrapper.find('[data-testid="kcal-preview"]').text()).toContain('1.5');
      await wrapper.find('form').trigger('submit.prevent');
      expect(lastSubmit(wrapper)).toEqual([
        'consumed',
        { type: 'SNACK', description: 'dentabite', timestamp: expect.any(String), pieceCount: 0.75 },
      ]);
    });

    it('steps by a quarter piece', async () => {
      const wrapper = mountForm('snack');
      await wrapper.find('[data-testid="amount-increase"]').trigger('click');
      expect((wrapper.find('[data-testid="piece-count-input"]').element as HTMLInputElement).value).toBe('0.25');
    });
  });

  describe('pee and poop', () => {
    it.each([
      ['pee', 'PEE'],
      ['poop', 'POOP'],
    ] as const)('logs %s with nothing to fill in', async (kind, type) => {
      const wrapper = mountForm(kind);
      expect(wrapper.find('[data-testid="amount-input"]').exists()).toBe(false);
      expect(wrapper.find('[data-testid="item-chips"]').exists()).toBe(false);
      expect(wrapper.find('[data-testid="submit-button"]').attributes('disabled')).toBeUndefined();
      await wrapper.find('form').trigger('submit.prevent');
      expect(lastSubmit(wrapper)).toEqual(['excreted', { type, description: '', timestamp: expect.any(String) }]);
    });

    it('lists what was already logged today', () => {
      const wrapper = mountForm('pee', {
        earlierToilet: [
          { id: '1', type: 'POOP', timestamp: new Date(2026, 2, 10, 8, 5).toISOString() },
          { id: '2', type: 'PEE', timestamp: new Date(2026, 2, 10, 11, 20).toISOString() },
        ],
      });
      const rows = wrapper.findAll('[data-testid="earlier-toilet"] li').map((li) => li.text());
      expect(rows).toHaveLength(2);
      expect(rows[0]).toMatch(/^Poop\s*08:05$/);
      expect(rows[1]).toMatch(/^Pee\s*11:20$/);
    });

    it('hides the earlier list when there is nothing yet', () => {
      expect(mountForm('poop').find('[data-testid="earlier-toilet"]').exists()).toBe(false);
    });
  });

  describe('time', () => {
    it('shows the time of opening on the chip and uses the moment of saving when it was not touched', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(2026, 2, 10, 14, 32));
      const wrapper = mountForm('pee');
      expect(wrapper.find('[data-testid="time-chip"]').text()).toBe('14:32');
      vi.setSystemTime(new Date(2026, 2, 10, 14, 40));
      await wrapper.find('form').trigger('submit.prevent');
      expect(hhmm(lastSubmit(wrapper)[1].timestamp)).toBe('14:40');
    });

    it('opens a picker from the chip and logs the chosen time', async () => {
      const wrapper = mountForm('poop');
      await setTimeVia(wrapper, '07:15');
      expect(wrapper.find('[data-testid="time-chip"]').text()).toBe('07:15');
      expect(wrapper.findComponent({ name: 'TimeSheet' }).exists()).toBe(false);
      await wrapper.find('form').trigger('submit.prevent');
      expect(hhmm(lastSubmit(wrapper)[1].timestamp)).toBe('07:15');
    });

    it('steps the time by one minute in the picker and keeps it when cancelled', async () => {
      const wrapper = mountForm('pee');
      await setTimeVia(wrapper, '10:00');
      await wrapper.find('[data-testid="time-chip"]').trigger('click');
      const sheet = wrapper.findComponent({ name: 'TimeSheet' });
      await sheet.find('[data-testid="time-earlier"]').trigger('click');
      expect((sheet.find('[data-testid="time-input"]').element as HTMLInputElement).value).toBe('09:59');
      await sheet.find('[data-testid="time-later"]').trigger('click');
      await sheet.find('[data-testid="time-later"]').trigger('click');
      expect((sheet.find('[data-testid="time-input"]').element as HTMLInputElement).value).toBe('10:01');
      await sheet.find('[data-testid="bottom-sheet-close"]').trigger('click');
      expect(wrapper.find('[data-testid="time-chip"]').text()).toBe('10:00');
    });
  });

  describe('status', () => {
    it('labels the button after what is being logged', () => {
      expect(mountForm('pee').find('[data-testid="submit-button"]').text()).toBe('Log pee');
      expect(mountForm('ate').find('[data-testid="submit-button"]').text()).toBe('Log eaten');
    });
  });
});
