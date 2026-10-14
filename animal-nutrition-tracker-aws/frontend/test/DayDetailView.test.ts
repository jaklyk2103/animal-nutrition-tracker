import { describe, it, expect, vi, afterEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createDeferred } from './helpers/deferred';

vi.mock('../src/api/client', async () => {
  const actual = await vi.importActual<typeof import('../src/api/client')>('../src/api/client');
  return { ...actual, getEntries: vi.fn() };
});

import DayDetailView from '../src/views/DayDetailView.vue';
import { getEntries, type Entry } from '../src/api/client';

describe('DayDetailView', () => {
  afterEach(() => {
    vi.mocked(getEntries).mockReset();
  });

  it('shows 3 skeleton entry rows before entries resolve, then the real rows', async () => {
    const entriesDeferred = createDeferred<Entry[]>();
    vi.mocked(getEntries).mockReturnValue(entriesDeferred.promise);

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
