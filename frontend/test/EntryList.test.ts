import { describe, it, expect, afterEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import EntryList from '../src/components/EntryList.vue';
import { localTimeString } from '../src/api/client';
import { setLanguage } from '../src/strings';

const entries = [
  {
    id: '1',
    timestamp: '2026-07-27T09:00:00.000Z',
    role: 'prepared',
    type: 'FOOD',
    description: 'Dry food',
    nettoWeightGrams: 50,
  },
  {
    id: '2',
    timestamp: '2026-07-27T10:00:00.000Z',
    role: 'consumed',
    type: 'FOOD',
    description: 'Dry food',
    nettoWeightGrams: 30,
    grossWeightGrams: 180,
  },
];

describe('EntryList', () => {
  afterEach(() => {
    setLanguage('en');
  });

  it('renders one row per entry with time, role, type, description, and weight(s)', () => {
    const wrapper = mount(EntryList, { props: { entries } });
    const rows = wrapper.findAll('[data-testid="entry-row"]');
    expect(rows).toHaveLength(2);
    expect(rows[0].text()).toContain(localTimeString(new Date(entries[0].timestamp)));
    expect(rows[0].text()).toContain('Prepared');
    expect(rows[0].text()).toContain('Food');
    expect(rows[0].text()).toContain('Dry food');
    expect(rows[0].text()).toContain('50g');
    expect(rows[1].text()).toContain(localTimeString(new Date(entries[1].timestamp)));
    expect(rows[1].text()).toContain('30g');
    expect(rows[1].text()).toContain('180g');
  });

  it("switches a row into edit mode when its edit button is clicked, pre-filled with the entry's amount and time", async () => {
    const wrapper = mount(EntryList, { props: { entries } });
    await wrapper.findAll('[data-testid="edit-button"]')[1].trigger('click');

    const editRow = wrapper.find('[data-testid="edit-row"]');
    expect(editRow.exists()).toBe(true);
    expect((editRow.find('[data-testid="edit-amount-input"]').element as HTMLInputElement).value).toBe('180');
    expect((editRow.find('[data-testid="edit-time-input"]').element as HTMLInputElement).value).toBe(
      localTimeString(new Date(entries[1].timestamp))
    );
  });

  it('cancels edit mode without emitting anything', async () => {
    const wrapper = mount(EntryList, { props: { entries } });
    await wrapper.findAll('[data-testid="edit-button"]')[0].trigger('click');
    await wrapper.find('[data-testid="cancel-edit-button"]').trigger('click');

    expect(wrapper.find('[data-testid="edit-row"]').exists()).toBe(false);
    expect(wrapper.emitted('edit')).toBeUndefined();
  });

  it('emits edit with the new amount and time when Save is clicked, keeping the original date', async () => {
    const wrapper = mount(EntryList, { props: { entries } });
    await wrapper.findAll('[data-testid="edit-button"]')[1].trigger('click');

    await wrapper.find('[data-testid="edit-amount-input"]').setValue('200');
    await wrapper.find('[data-testid="edit-time-input"]').setValue('11:15');
    await wrapper.find('[data-testid="save-edit-button"]').trigger('click');

    const expectedTimestamp = new Date(entries[1].timestamp);
    expectedTimestamp.setHours(11, 15, 0, 0);

    expect(wrapper.emitted('edit')?.[0]).toEqual([
      {
        id: '2',
        role: 'consumed',
        type: 'FOOD',
        description: 'Dry food',
        timestamp: expectedTimestamp.toISOString(),
        grossWeightGrams: 200,
      },
    ]);
  });

  it('emits edit with nettoWeightGrams when editing an entry that only has a netto weight', async () => {
    const wrapper = mount(EntryList, { props: { entries } });
    await wrapper.findAll('[data-testid="edit-button"]')[0].trigger('click');

    expect((wrapper.find('[data-testid="edit-amount-input"]').element as HTMLInputElement).value).toBe('50');

    await wrapper.find('[data-testid="edit-amount-input"]').setValue('65');
    await wrapper.find('[data-testid="edit-time-input"]').setValue('09:30');
    await wrapper.find('[data-testid="save-edit-button"]').trigger('click');

    const expectedTimestamp = new Date(entries[0].timestamp);
    expectedTimestamp.setHours(9, 30, 0, 0);

    expect(wrapper.emitted('edit')?.[0]).toEqual([
      {
        id: '1',
        role: 'prepared',
        type: 'FOOD',
        description: 'Dry food',
        timestamp: expectedTimestamp.toISOString(),
        nettoWeightGrams: 65,
      },
    ]);
  });

  it('returns to display mode after Save', async () => {
    const wrapper = mount(EntryList, { props: { entries } });
    await wrapper.findAll('[data-testid="edit-button"]')[0].trigger('click');
    await wrapper.find('[data-testid="edit-amount-input"]').setValue('60');
    await wrapper.find('[data-testid="edit-time-input"]').setValue('09:00');
    await wrapper.find('[data-testid="save-edit-button"]').trigger('click');

    expect(wrapper.find('[data-testid="edit-row"]').exists()).toBe(false);
  });

  it('only allows one row to be in edit mode at a time', async () => {
    const wrapper = mount(EntryList, { props: { entries } });
    await wrapper.findAll('[data-testid="edit-button"]')[0].trigger('click');
    // Entry 1's edit-button is now gone (its row shows the edit form instead),
    // so entry 2's edit-button has shifted down to index 0.
    await wrapper.findAll('[data-testid="edit-button"]')[0].trigger('click');

    expect(wrapper.findAll('[data-testid="edit-row"]')).toHaveLength(1);
    expect((wrapper.find('[data-testid="edit-amount-input"]').element as HTMLInputElement).value).toBe('180');
  });

  it('emits delete with role and id when its delete button is clicked', async () => {
    const wrapper = mount(EntryList, { props: { entries } });
    await wrapper.findAll('[data-testid="delete-button"]')[1].trigger('click');
    expect(wrapper.emitted('delete')?.[0]).toEqual([{ role: 'consumed', id: '2' }]);
  });

  it('re-renders role and type labels in Polish after switching language', async () => {
    const wrapper = mount(EntryList, { props: { entries } });

    setLanguage('pl');
    await nextTick();

    const rows = wrapper.findAll('[data-testid="entry-row"]');
    expect(rows[0].text()).toContain('Przygotowane');
    expect(rows[0].text()).toContain('Jedzenie');
  });

  it('renders 3 skeleton rows and no real rows when loading is true', () => {
    const wrapper = mount(EntryList, { props: { entries, loading: true } });
    expect(wrapper.findAll('[data-testid="entry-row-skeleton"]')).toHaveLength(3);
    expect(wrapper.findAll('[data-testid="entry-row"]')).toHaveLength(0);
  });

  it('renders real rows, not skeletons, when loading is false (default)', () => {
    const wrapper = mount(EntryList, { props: { entries } });
    expect(wrapper.findAll('[data-testid="entry-row-skeleton"]')).toHaveLength(0);
    expect(wrapper.findAll('[data-testid="entry-row"]')).toHaveLength(2);
  });
});
