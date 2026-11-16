import { describe, it, expect, vi, afterEach } from 'vitest';
import { mount, RouterLinkStub, flushPromises } from '@vue/test-utils';
import { createDeferred } from './helpers/deferred';

vi.mock('../src/api/client', async () => {
  const actual = await vi.importActual<typeof import('../src/api/client')>('../src/api/client');
  return { ...actual, getSummary: vi.fn() };
});

import HistoryView from '../src/views/HistoryView.vue';
import { getSummary, type SummaryRow } from '../src/api/client';

describe('HistoryView', () => {
  afterEach(() => {
    vi.mocked(getSummary).mockReset();
  });

  it('shows 3 skeleton DaySummary cards before the summary resolves, then the real rows', async () => {
    const summaryDeferred = createDeferred<SummaryRow[]>();
    vi.mocked(getSummary).mockReturnValue(summaryDeferred.promise);

    const wrapper = mount(HistoryView, { global: { stubs: { RouterLink: RouterLinkStub } } });

    expect(wrapper.findAll('[data-testid="day-summary"]')).toHaveLength(3);
    expect(wrapper.findAll('[data-testid="day-summary-stat-skeleton"]').length).toBeGreaterThan(0);

    summaryDeferred.resolve([
      { date: '2026-07-29', food: [{ description: 'Dry food', grams: 35 }], drink: [], snacks: [] },
      { date: '2026-07-28', food: [], drink: [], snacks: [] },
    ]);
    await flushPromises();

    expect(wrapper.findAll('[data-testid="day-summary"]')).toHaveLength(2);
    expect(wrapper.find('[data-testid="day-summary-stat-skeleton"]').exists()).toBe(false);
  });

  it('shows calories on each day card and expands the details on click', async () => {
    vi.mocked(getSummary).mockResolvedValue([
      { date: '2026-07-29', food: [{ description: 'Sucha karma', grams: 100 }], drink: [], snacks: [] },
    ]);

    const wrapper = mount(HistoryView, { global: { stubs: { RouterLink: RouterLinkStub } } });
    await flushPromises();

    expect(wrapper.find('[data-testid="day-summary-calories"]').text()).toContain('350 kcal');
    expect(wrapper.find('[data-testid="day-summary-totals"]').exists()).toBe(false);
    await wrapper.find('[data-testid="day-summary-totals-toggle"]').trigger('click');
    expect(wrapper.find('[data-testid="day-summary-food"]').text()).toContain('Sucha karma — 100g');
  });

  it('folds snack kcal from the summary into each day card total', async () => {
    vi.mocked(getSummary).mockResolvedValue([
      { date: '2026-07-29', food: [], drink: [], snacks: [{ description: 'wątrobka', pieceCount: 2 }] },
    ]);

    const wrapper = mount(HistoryView, { global: { stubs: { RouterLink: RouterLinkStub } } });
    await flushPromises();

    expect(wrapper.find('[data-testid="day-summary-calories"]').text()).toContain('12 kcal');
  });
});
