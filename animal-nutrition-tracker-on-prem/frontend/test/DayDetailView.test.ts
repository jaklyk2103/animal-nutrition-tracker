import { describe, it, expect, vi, afterEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createDeferred } from './helpers/deferred';

vi.mock('../src/api/client', async () => {
  const actual = await vi.importActual<typeof import('../src/api/client')>('../src/api/client');
  return { ...actual, getEntries: vi.fn(), getLabels: vi.fn(), createEntry: vi.fn() };
});

import DayDetailView from '../src/views/DayDetailView.vue';
import { getEntries, getLabels, createEntry, type Entry } from '../src/api/client';

describe('DayDetailView', () => {
  afterEach(() => {
    vi.mocked(getEntries).mockReset();
    vi.mocked(getLabels).mockReset();
    vi.mocked(createEntry).mockReset();
  });

  it('adds an entry to the shown day, at the chosen time on that day', async () => {
    vi.mocked(getEntries).mockResolvedValue([]);
    vi.mocked(getLabels).mockResolvedValue([]);
    vi.mocked(createEntry).mockResolvedValue({} as Entry);
    const wrapper = mount(DayDetailView, { props: { date: '2026-07-28' }, attachTo: document.body });
    await flushPromises();

    await wrapper.find('[data-testid="new-entry-fab"]').trigger('click');
    await wrapper.findComponent({ name: 'EntryComposer' }).find('[data-testid="kind-vomit"]').trigger('click');
    await wrapper.findComponent({ name: 'EntryForm' }).find('form').trigger('submit.prevent');
    await flushPromises();

    expect(createEntry).toHaveBeenCalledTimes(1);
    const [role, payload] = vi.mocked(createEntry).mock.calls[0];
    expect(role).toBe('excreted');
    expect(payload).toMatchObject({ type: 'VOMIT', description: '', day: '2026-07-28' });
    const saved = new Date(payload.timestamp!);
    expect([saved.getFullYear(), saved.getMonth() + 1, saved.getDate()]).toEqual([2026, 7, 28]);
    expect(getEntries).toHaveBeenLastCalledWith('2026-07-28');
    wrapper.unmount();
  });

  it('shows 3 skeleton entry rows before entries resolve, then the real rows', async () => {
    const entriesDeferred = createDeferred<Entry[]>();
    vi.mocked(getEntries).mockReturnValue(entriesDeferred.promise);
    vi.mocked(getLabels).mockResolvedValue([]);

    const wrapper = mount(DayDetailView, { props: { date: '2026-07-28' } });

    expect(wrapper.findAll('[data-testid="entry-row-skeleton"]')).toHaveLength(3);
    expect(wrapper.findAll('[data-testid="entry-row"]')).toHaveLength(0);

    entriesDeferred.resolve([
      {
        id: '1',
        timestamp: '2026-07-28T09:00:00.000Z',
        role: 'prepared',
        type: 'FOOD',
        description: 'Dry food',
        nettoWeightGrams: 50,
      },
    ]);
    await flushPromises();

    expect(wrapper.findAll('[data-testid="entry-row-skeleton"]')).toHaveLength(0);
    expect(wrapper.findAll('[data-testid="entry-row"]')).toHaveLength(1);
  });
});
