import { describe, it, expect, vi, afterEach } from 'vitest';
import { mount, RouterLinkStub, flushPromises } from '@vue/test-utils';
import { nextTick } from 'vue';
import { createDeferred } from './helpers/deferred';

vi.mock('../src/api/client', async () => {
  const actual = await vi.importActual<typeof import('../src/api/client')>('../src/api/client');
  return {
    ...actual,
    getEntries: vi.fn(),
    getSummary: vi.fn(),
    getLabels: vi.fn(),
    createEntry: vi.fn(),
  };
});

import TodayView from '../src/views/TodayView.vue';
import { getEntries, getSummary, getLabels, localDateString, type Entry, type SummaryRow } from '../src/api/client';

describe('TodayView', () => {
  afterEach(() => {
    vi.mocked(getEntries).mockReset();
    vi.mocked(getSummary).mockReset();
    vi.mocked(getLabels).mockReset();
  });

  it('shows skeletons for summary and entries on first load, then reveals each independently as its data resolves', async () => {
    const entriesDeferred = createDeferred<Entry[]>();
    const summaryDeferred = createDeferred<SummaryRow[]>();
    vi.mocked(getEntries).mockReturnValue(entriesDeferred.promise);
    vi.mocked(getSummary).mockReturnValue(summaryDeferred.promise);
    vi.mocked(getLabels).mockResolvedValue([]);

    const wrapper = mount(TodayView, {
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    await nextTick();

    expect(wrapper.find('[data-testid="day-summary-food-skeleton"]').exists()).toBe(true);
    expect(wrapper.findAll('[data-testid="entry-row-skeleton"]')).toHaveLength(3);

    summaryDeferred.resolve([
      { date: localDateString(), food: [{ description: 'Dry food', grams: 35 }], drink: [] },
    ]);
    await flushPromises();

    expect(wrapper.find('[data-testid="day-summary-food-skeleton"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="day-summary-food"]').text()).toContain('Dry food');
    expect(wrapper.findAll('[data-testid="entry-row-skeleton"]')).toHaveLength(3);

    entriesDeferred.resolve([]);
    await flushPromises();

    expect(wrapper.findAll('[data-testid="entry-row-skeleton"]')).toHaveLength(0);
  });

  it('does not re-show the entry list skeleton when refresh() runs again after an action', async () => {
    vi.mocked(getEntries).mockResolvedValue([]);
    vi.mocked(getSummary).mockResolvedValue([]);
    vi.mocked(getLabels).mockResolvedValue([]);

    const wrapper = mount(TodayView, {
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    await flushPromises();
    expect(wrapper.findAll('[data-testid="entry-row-skeleton"]')).toHaveLength(0);

    const { createEntry } = await import('../src/api/client');
    vi.mocked(createEntry).mockResolvedValue({
      id: '1',
      type: 'FOOD',
      description: 'Dry food',
      timestamp: new Date().toISOString(),
      role: 'prepared',
      nettoWeightGrams: 50,
    });

    const preparedPanel = wrapper.find('[data-testid="prepared-panel"]');
    await preparedPanel.find('[data-testid="description-input"]').setValue('Dry food');
    await preparedPanel.find('[data-testid="amount-input"]').setValue('50');
    await preparedPanel.find('[data-testid="time-input"]').setValue('08:00');
    await preparedPanel.find('form').trigger('submit.prevent');

    expect(wrapper.find('[data-testid="entry-row-skeleton"]').exists()).toBe(false);
    await flushPromises();
    expect(wrapper.find('[data-testid="entry-row-skeleton"]').exists()).toBe(false);
  });
});
