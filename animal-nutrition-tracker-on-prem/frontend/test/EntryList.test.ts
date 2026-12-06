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

async function openActions(wrapper: ReturnType<typeof mount>, index: number) {
  await wrapper.findAll('[data-testid="entry-actions-toggle"]')[index].trigger('click');
}

describe('EntryList', () => {
  afterEach(() => {
    setLanguage('en');
  });

  it('names food after its type, and a mix after its parts', () => {
    const wrapper = mount(EntryList, {
      props: {
        entries: [
          { ...entries[0], id: 'a', description: 'dry' },
          { ...entries[0], id: 'b', description: 'mix 50/40/30' },
          { ...entries[0], id: 'c', type: 'DRINK', description: 'dry' },
        ],
      },
    });
    expect(wrapper.findAll('[data-testid="entry-description"]').map((d) => d.text())).toEqual([
      'Dry food',
      'Mix (Dry 30 · Wet 50 · Water 40)',
      'dry',
    ]);
  });

  it('renders one row per entry with time, role, type, description, and weight(s)', () => {
    const wrapper = mount(EntryList, { props: { entries } });
    const rows = wrapper.findAll('[data-testid="entry-row"]');
    expect(rows).toHaveLength(2);
    expect(rows[0].text()).toContain(localTimeString(new Date(entries[0].timestamp)));
    expect(rows[0].text()).toContain('Prepared');
    expect(rows[0].text()).toContain('Dry food');
    expect(rows[0].text()).toContain('50g');
    expect(rows[1].text()).toContain(localTimeString(new Date(entries[1].timestamp)));
    expect(rows[1].text()).toContain('30g');
    expect(rows[1].text()).toContain('180g');
  });

  it("switches a row into edit mode when its edit button is clicked, pre-filled with the entry's amount and time", async () => {
    const wrapper = mount(EntryList, { props: { entries } });
    await openActions(wrapper, 1);
    await wrapper.find('[data-testid="edit-button"]').trigger('click');

    const editRow = wrapper.find('[data-testid="edit-row"]');
    expect(editRow.exists()).toBe(true);
    expect((editRow.find('[data-testid="edit-amount-input"]').element as HTMLInputElement).value).toBe('180');
    expect((editRow.find('[data-testid="edit-time-input"]').element as HTMLInputElement).value).toBe(
      localTimeString(new Date(entries[1].timestamp))
    );
  });

  it('cancels edit mode without emitting anything', async () => {
    const wrapper = mount(EntryList, { props: { entries } });
    await openActions(wrapper, 0);
    await wrapper.find('[data-testid="edit-button"]').trigger('click');
    await wrapper.find('[data-testid="cancel-edit-button"]').trigger('click');

    expect(wrapper.find('[data-testid="edit-row"]').exists()).toBe(false);
    expect(wrapper.emitted('edit')).toBeUndefined();
  });

  it('emits edit with the new amount and time when Save is clicked, keeping the original date', async () => {
    const wrapper = mount(EntryList, { props: { entries } });
    await openActions(wrapper, 1);
    await wrapper.find('[data-testid="edit-button"]').trigger('click');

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
    await openActions(wrapper, 0);
    await wrapper.find('[data-testid="edit-button"]').trigger('click');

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
    await openActions(wrapper, 0);
    await wrapper.find('[data-testid="edit-button"]').trigger('click');
    await wrapper.find('[data-testid="edit-amount-input"]').setValue('60');
    await wrapper.find('[data-testid="edit-time-input"]').setValue('09:00');
    await wrapper.find('[data-testid="save-edit-button"]').trigger('click');

    expect(wrapper.find('[data-testid="edit-row"]').exists()).toBe(false);
  });

  it('only allows one row to be in edit mode at a time', async () => {
    const wrapper = mount(EntryList, { props: { entries } });
    await openActions(wrapper, 0);
    await wrapper.find('[data-testid="edit-button"]').trigger('click');
    // Entry 1's edit-button is now gone (its row shows the edit form instead),
    // so entry 2's edit-button has shifted down to index 0.
    await openActions(wrapper, 0);
    await wrapper.find('[data-testid="edit-button"]').trigger('click');

    expect(wrapper.findAll('[data-testid="edit-row"]')).toHaveLength(1);
    expect((wrapper.find('[data-testid="edit-amount-input"]').element as HTMLInputElement).value).toBe('180');
  });

  it('hides edit and delete in a dropdown menu opened by the actions toggle, with icon and label', async () => {
    const wrapper = mount(EntryList, { props: { entries } });
    expect(wrapper.find('[data-testid="edit-button"]').exists()).toBe(false);
    await openActions(wrapper, 0);
    const editButton = wrapper.find('[data-testid="edit-button"]');
    const deleteButton = wrapper.find('[data-testid="delete-button"]');

    expect(editButton.find('svg').exists()).toBe(true);
    expect(editButton.attributes('role')).toBe('menuitem');
    expect(editButton.text()).toBe('Edit');
    expect(deleteButton.find('svg').exists()).toBe(true);
    expect(wrapper.find('[data-testid="entry-actions"]').attributes('role')).toBe('menu');
    expect(deleteButton.text()).toBe('Delete');
    await openActions(wrapper, 0);
    expect(wrapper.find('[data-testid="edit-button"]').exists()).toBe(false);
  });

  it('renders icon-only save and cancel buttons with accessible labels in edit mode', async () => {
    const wrapper = mount(EntryList, { props: { entries } });
    await openActions(wrapper, 0);
    await wrapper.find('[data-testid="edit-button"]').trigger('click');

    const saveButton = wrapper.find('[data-testid="save-edit-button"]');
    const cancelButton = wrapper.find('[data-testid="cancel-edit-button"]');
    expect(saveButton.find('svg').exists()).toBe(true);
    expect(saveButton.attributes('aria-label')).toBe('Save');
    expect(cancelButton.find('svg').exists()).toBe(true);
    expect(cancelButton.attributes('aria-label')).toBe('Cancel');
  });

  it('clicking delete shows an inline confirmation instead of deleting immediately', async () => {
    const wrapper = mount(EntryList, { props: { entries } });
    await openActions(wrapper, 1);
    await wrapper.find('[data-testid="delete-button"]').trigger('click');

    expect(wrapper.emitted('delete')).toBeUndefined();
    const confirmation = wrapper.find('[data-testid="delete-confirmation"]');
    expect(confirmation.exists()).toBe(true);
    expect(confirmation.text()).toContain('Delete?');
  });

  it('confirming the delete emits delete with role and id', async () => {
    const wrapper = mount(EntryList, { props: { entries } });
    await openActions(wrapper, 1);
    await wrapper.find('[data-testid="delete-button"]').trigger('click');
    await wrapper.find('[data-testid="confirm-delete-button"]').trigger('click');

    expect(wrapper.emitted('delete')?.[0]).toEqual([{ role: 'consumed', id: '2' }]);
    expect(wrapper.find('[data-testid="delete-confirmation"]').exists()).toBe(false);
  });

  it('cancelling the delete confirmation emits nothing and closes the menu', async () => {
    const wrapper = mount(EntryList, { props: { entries } });
    await openActions(wrapper, 1);
    await wrapper.find('[data-testid="delete-button"]').trigger('click');
    await wrapper.find('[data-testid="cancel-delete-button"]').trigger('click');

    expect(wrapper.emitted('delete')).toBeUndefined();
    expect(wrapper.find('[data-testid="delete-confirmation"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="entry-actions"]').exists()).toBe(false);
  });

  it('introduces the list with a header showing the date and prepared/consumed counts', () => {
    const wrapper = mount(EntryList, { props: { entries, date: '2026-07-28' } });
    expect(wrapper.find('[data-testid="entries-header"]').text()).toContain('Entries');
    expect(wrapper.find('[data-testid="entries-date"]').exists()).toBe(true);
    const prepared = entries.filter((e) => e.role === 'prepared').length;
    expect(wrapper.find('[data-testid="entries-prepared-count"]').text()).toBe(`${prepared} prepared`);
    expect(wrapper.find('[data-testid="entries-consumed-count"]').text()).toBe(`${entries.length - prepared} consumed`);
  });

  it('shows an empty state inside the section when there are no entries', () => {
    const wrapper = mount(EntryList, { props: { entries: [] } });
    expect(wrapper.find('[data-testid="entries-empty"]').exists()).toBe(true);
  });

  it('closes the dropdown on Escape and on a click outside it', async () => {
    const wrapper = mount(EntryList, { props: { entries }, attachTo: document.body });
    await openActions(wrapper, 0);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await nextTick();
    expect(wrapper.find('[data-testid="entry-actions"]').exists()).toBe(false);

    await openActions(wrapper, 0);
    document.body.click();
    await nextTick();
    expect(wrapper.find('[data-testid="entry-actions"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it('shows the delete confirmation in the row, not in the dropdown, once Delete is chosen', async () => {
    const wrapper = mount(EntryList, { props: { entries } });
    await openActions(wrapper, 0);
    await wrapper.find('[data-testid="delete-button"]').trigger('click');
    expect(wrapper.find('[data-testid="entry-actions"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="delete-confirm-row"]').exists()).toBe(true);
  });

  it('only shows the delete confirmation for one row at a time', async () => {
    const wrapper = mount(EntryList, { props: { entries } });
    await openActions(wrapper, 0);
    await wrapper.find('[data-testid="delete-button"]').trigger('click');
    await openActions(wrapper, 1);
    await wrapper.find('[data-testid="delete-button"]').trigger('click');

    expect(wrapper.findAll('[data-testid="delete-confirmation"]')).toHaveLength(1);
  });

  it('re-renders role and type labels in Polish after switching language', async () => {
    const wrapper = mount(EntryList, { props: { entries } });

    setLanguage('pl');
    await nextTick();

    const rows = wrapper.findAll('[data-testid="entry-row"]');
    expect(rows[0].text()).toContain('Przygotowane');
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

  describe('snack entries', () => {
    const snackEntries = [
      {
        id: '3',
        timestamp: '2026-07-27T11:00:00.000Z',
        role: 'consumed',
        type: 'SNACK',
        description: 'wątrobka',
        pieceCount: 1.5,
      },
    ];

    it('shows the piece count instead of grams, and the Snack type label', () => {
      const wrapper = mount(EntryList, { props: { entries: snackEntries } });
      const row = wrapper.find('[data-testid="entry-row"]');
      expect(row.text()).toContain('wątrobka');
      expect(row.text()).toContain('1.5');
      expect(row.text()).not.toMatch(/1\.5g/);
    });

    it('pre-fills the edit field with the piece count', async () => {
      const wrapper = mount(EntryList, { props: { entries: snackEntries } });
      await openActions(wrapper, 0);
      await wrapper.find('[data-testid="edit-button"]').trigger('click');
      expect((wrapper.find('[data-testid="edit-amount-input"]').element as HTMLInputElement).value).toBe('1.5');
    });

    it('emits edit with the updated pieceCount', async () => {
      const wrapper = mount(EntryList, { props: { entries: snackEntries } });
      await openActions(wrapper, 0);
      await wrapper.find('[data-testid="edit-button"]').trigger('click');
      await wrapper.find('[data-testid="edit-amount-input"]').setValue('2');
      await wrapper.find('[data-testid="edit-time-input"]').setValue('12:00');
      await wrapper.find('[data-testid="save-edit-button"]').trigger('click');

      const expectedTimestamp = new Date(snackEntries[0].timestamp);
      expectedTimestamp.setHours(12, 0, 0, 0);

      expect(wrapper.emitted('edit')?.[0]).toEqual([
        {
          id: '3',
          role: 'consumed',
          type: 'SNACK',
          description: 'wątrobka',
          timestamp: expectedTimestamp.toISOString(),
          pieceCount: 2,
        },
      ]);
    });
  });
  describe('toilet entries', () => {
    const toilet = [
      { id: 't1', timestamp: '2026-07-27T08:05:00.000Z', role: 'excreted', type: 'POOP', description: '' },
      { id: 't2', timestamp: '2026-07-27T11:20:00.000Z', role: 'excreted', type: 'PEE', description: '' },
    ];

    it('names the row after what happened and shows an icon instead of an amount', () => {
      const wrapper = mount(EntryList, { props: { entries: toilet } });
      const rows = wrapper.findAll('[data-testid="entry-row"]');
      expect(rows.map((r) => r.find('[data-testid="entry-description"]').text())).toEqual(['Poop', 'Pee']);
      expect(rows[0].text()).toContain('Toilet');
      expect(rows[0].find('[data-testid="entry-amount"]').exists()).toBe(false);
      expect(rows[0].find('[data-look="poop"]').exists()).toBe(true);
      expect(rows[1].find('[data-look="pee"]').exists()).toBe(true);
    });

    it('counts toilet entries in the header only when there are some', () => {
      expect(mount(EntryList, { props: { entries } }).find('[data-testid="entries-excreted-count"]').exists()).toBe(false);
      const wrapper = mount(EntryList, { props: { entries: [...entries, ...toilet] } });
      expect(wrapper.find('[data-testid="entries-excreted-count"]').text()).toBe('2 toilet');
      expect(wrapper.find('[data-testid="entries-prepared-count"]').text()).toContain('1');
    });

    it('shows vomiting as "other", not as a toilet entry', () => {
      const vomit = { id: 'v1', timestamp: '2026-07-27T12:00:00.000Z', role: 'excreted', type: 'VOMIT', description: '' };
      const wrapper = mount(EntryList, { props: { entries: [...toilet, vomit] } });
      expect(wrapper.find('[data-testid="entries-excreted-count"]').text()).toBe('2 toilet');
      expect(wrapper.find('[data-testid="entries-other-count"]').text()).toBe('1 other');
      const row = wrapper.findAll('[data-testid="entry-row"]').find((r) => r.find('[data-look="vomit"]').exists())!;
      expect(row.text()).toContain('Vomiting');
      expect(row.text()).toContain('Other');
      expect(row.text()).not.toContain('Toilet');
    });

    it('edits only the time, without asking for an amount', async () => {
      const wrapper = mount(EntryList, { props: { entries: [toilet[1]] } });
      await openActions(wrapper, 0);
      await wrapper.find('[data-testid="edit-button"]').trigger('click');
      expect(wrapper.find('[data-testid="edit-amount-input"]').exists()).toBe(false);
      await wrapper.find('[data-testid="edit-time-input"]').setValue('12:30');
      await wrapper.find('[data-testid="save-edit-button"]').trigger('click');
      const [submission] = wrapper.emitted('edit')![0] as [Record<string, unknown>];
      expect(submission).toMatchObject({ id: 't2', role: 'excreted', type: 'PEE', description: '' });
      expect(submission).not.toHaveProperty('nettoWeightGrams');
      expect(submission).not.toHaveProperty('grossWeightGrams');
      expect(submission).not.toHaveProperty('pieceCount');
      expect(localTimeString(new Date(submission.timestamp as string))).toBe('12:30');
    });

    it('deletes through the same menu and confirmation as other entries', async () => {
      const wrapper = mount(EntryList, { props: { entries: [toilet[0]] } });
      await openActions(wrapper, 0);
      await wrapper.find('[data-testid="delete-button"]').trigger('click');
      await wrapper.find('[data-testid="confirm-delete-button"]').trigger('click');
      expect(wrapper.emitted('delete')?.[0]).toEqual([{ role: 'excreted', id: 't1' }]);
    });
  });
  describe('save status', () => {
    const header = (status: 'idle' | 'pending' | 'success' | 'error') =>
      mount(EntryList, { props: { entries, status } }).find('[data-testid="entries-header"]');

    it('shows nothing when idle', () => {
      const h = header('idle');
      expect(h.find('[data-testid="status-spinner"]').exists()).toBe(false);
      expect(h.find('[data-testid="status-success"]').exists()).toBe(false);
      expect(h.find('[data-testid="status-error"]').exists()).toBe(false);
    });

    it('shows a spinner, a tick or a cross in the heading', () => {
      expect(header('pending').find('[data-testid="status-spinner"]').exists()).toBe(true);
      expect(header('success').find('[data-testid="status-success"]').exists()).toBe(true);
      expect(header('error').find('[data-testid="status-error"]').exists()).toBe(true);
    });
  });
});
