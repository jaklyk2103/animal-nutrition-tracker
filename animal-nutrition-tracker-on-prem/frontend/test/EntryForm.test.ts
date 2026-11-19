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

  describe('prepared food and drink', () => {
    it('logs gross weight by default, under a typed label', async () => {
      const wrapper = mountForm('prepared-food');
      await wrapper.find('[data-testid="description-input"]').setValue('Wet food');
      await wrapper.find('[data-testid="amount-input"]').setValue('80');
      await wrapper.find('form').trigger('submit.prevent');
      expect(lastSubmit(wrapper)).toEqual([
        'prepared',
        { type: 'FOOD', description: 'Wet food', timestamp: expect.any(String), grossWeightGrams: 80 },
      ]);
    });

    it('logs netto weight once "Bowl + content" is switched off', async () => {
      const wrapper = mountForm('prepared-drink');
      await wrapper.find('[data-testid="description-input"]').setValue('Water');
      await wrapper.find('[data-testid="gross-checkbox"]').setValue(false);
      await wrapper.find('[data-testid="amount-input"]').setValue('150');
      await wrapper.find('form').trigger('submit.prevent');
      expect(lastSubmit(wrapper)[1]).toMatchObject({ type: 'DRINK', description: 'Water', nettoWeightGrams: 150 });
    });

    it('offers recent labels of its own type as chips that fill the label', async () => {
      const wrapper = mountForm('prepared-food');
      expect(wrapper.findAll('[data-testid="item-chip"]').map((c) => c.text())).toEqual(['Dry food']);
      await chip(wrapper, 'Dry food');
      expect((wrapper.find('[data-testid="description-input"]').element as HTMLInputElement).value).toBe('Dry food');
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

    it('steps the time by five minutes in the picker and keeps it when cancelled', async () => {
      const wrapper = mountForm('pee');
      await setTimeVia(wrapper, '10:00');
      await wrapper.find('[data-testid="time-chip"]').trigger('click');
      const sheet = wrapper.findComponent({ name: 'TimeSheet' });
      await sheet.find('[data-testid="time-earlier"]').trigger('click');
      expect((sheet.find('[data-testid="time-input"]').element as HTMLInputElement).value).toBe('09:55');
      await sheet.find('[data-testid="time-later"]').trigger('click');
      await sheet.find('[data-testid="time-later"]').trigger('click');
      expect((sheet.find('[data-testid="time-input"]').element as HTMLInputElement).value).toBe('10:05');
      await sheet.find('[data-testid="bottom-sheet-close"]').trigger('click');
      expect(wrapper.find('[data-testid="time-chip"]').text()).toBe('10:00');
    });
  });

  describe('status', () => {
    it('shows a spinner and blocks submitting while pending', () => {
      const wrapper = mountForm('pee', { status: 'pending' });
      expect(wrapper.find('[data-testid="status-spinner"]').exists()).toBe(true);
      expect(wrapper.find('[data-testid="submit-button"]').attributes('disabled')).toBeDefined();
    });

    it('shows a cross on error', () => {
      expect(mountForm('pee', { status: 'error' }).find('[data-testid="status-error"]').exists()).toBe(true);
    });

    it('shows a tick on success', () => {
      expect(mountForm('pee', { status: 'success' }).find('[data-testid="status-success"]').exists()).toBe(true);
    });

    it('labels the button after what is being logged', () => {
      expect(mountForm('pee').find('[data-testid="submit-button"]').text()).toBe('Log pee');
      expect(mountForm('ate').find('[data-testid="submit-button"]').text()).toBe('Log eaten');
    });
  });
});
