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
import {
  getEntries,
  getSummary,
  getLabels,
  createEntry,
  localDateString,
  type Entry,
  type SummaryRow,
} from '../src/api/client';
import { undoFinishDay, nextLocalDateString } from '../src/dayFinish';

async function mountLoadedTodayView() {
  vi.mocked(getEntries).mockResolvedValue([]);
  vi.mocked(getSummary).mockResolvedValue([]);
  vi.mocked(getLabels).mockResolvedValue([]);
  const wrapper = mount(TodayView, {
    global: { stubs: { RouterLink: RouterLinkStub } },
  });
  await flushPromises();
  return wrapper;
}

async function openComposer(wrapper: ReturnType<typeof mount>) {
  await wrapper.find('[data-testid="new-entry-fab"]').trigger('click');
}

async function finishDayViaConfirmation(wrapper: ReturnType<typeof mount>) {
  await wrapper.find('[data-testid="finish-day-button"]').trigger('click');
  await wrapper.find('[data-testid="confirm-finish-day-button"]').trigger('click');
  await flushPromises();
}

async function submitPreparedEntry(wrapper: ReturnType<typeof mount>) {
  vi.mocked(createEntry).mockResolvedValue({
    id: '1',
    type: 'FOOD',
    description: 'Dry food',
    timestamp: new Date().toISOString(),
    role: 'prepared',
    nettoWeightGrams: 50,
  });
  await openComposer(wrapper);
  await wrapper.find('[data-testid="kind-prepared-food"]').trigger('click');
  const preparedPanel = wrapper;
  await preparedPanel.find('[data-testid="description-input"]').setValue('Dry food');
  await preparedPanel.find('[data-testid="amount-input"]').setValue('50');
  await preparedPanel.find('form').trigger('submit.prevent');
  await flushPromises();
}

describe('TodayView', () => {
  afterEach(() => {
    vi.mocked(getEntries).mockReset();
    vi.mocked(getSummary).mockReset();
    vi.mocked(getLabels).mockReset();
    vi.mocked(createEntry).mockReset();
    undoFinishDay();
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

    expect(wrapper.find('[data-testid="day-summary-stat-skeleton"]').exists()).toBe(true);
    expect(wrapper.findAll('[data-testid="entry-row-skeleton"]')).toHaveLength(3);

    summaryDeferred.resolve([
      { date: localDateString(), food: [{ description: 'Dry food', grams: 35 }], drink: [], snacks: [] },
    ]);
    await flushPromises();

    expect(wrapper.find('[data-testid="day-summary-stat-skeleton"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="day-summary-calories"]').text()).toContain('123 kcal');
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

    await openComposer(wrapper);
    await wrapper.find('[data-testid="kind-prepared-food"]').trigger('click');
    const preparedPanel = wrapper;
    await preparedPanel.find('[data-testid="description-input"]').setValue('Dry food');
    await preparedPanel.find('[data-testid="amount-input"]').setValue('50');
    await preparedPanel.find('form').trigger('submit.prevent');

    expect(wrapper.find('[data-testid="entry-row-skeleton"]').exists()).toBe(false);
    await flushPromises();
    expect(wrapper.find('[data-testid="entry-row-skeleton"]').exists()).toBe(false);
  });

  it('hides the entry form until the + button is pressed, and closes it from the sheet', async () => {
    const wrapper = await mountLoadedTodayView();
    expect(wrapper.find('[data-testid="bottom-sheet"]').exists()).toBe(false);
    expect(wrapper.find('form').exists()).toBe(false);

    await openComposer(wrapper);
    expect(wrapper.find('[data-testid="entry-kind-picker"]').exists()).toBe(true);

    await wrapper.find('[data-testid="bottom-sheet-close"]').trigger('click');
    expect(wrapper.find('[data-testid="bottom-sheet"]').exists()).toBe(false);
  });

  it('closes the composer as soon as an entry is submitted', async () => {
    const wrapper = await mountLoadedTodayView();
    vi.mocked(createEntry).mockReturnValue(new Promise(() => {}));
    await submitPreparedEntry(wrapper);
    expect(wrapper.find('[data-testid="bottom-sheet"]').exists()).toBe(false);
  });

  it('closes the composer at once and shows the error on the page when saving fails', async () => {
    const wrapper = await mountLoadedTodayView();
    vi.mocked(createEntry).mockRejectedValue(new Error('boom'));
    await openComposer(wrapper);
    await wrapper.find('[data-testid="kind-prepared-food"]').trigger('click');
    const panel = wrapper;
    await panel.find('[data-testid="description-input"]').setValue('Dry food');
    await panel.find('[data-testid="amount-input"]').setValue('50');
    await panel.find('form').trigger('submit.prevent');
    await flushPromises();

    expect(wrapper.find('form').exists()).toBe(false);
    expect(wrapper.text()).toContain('boom');
    expect(wrapper.find('[data-testid="status-error"]').exists()).toBe(true);
  });

  it('sends today as the entry day when the day is not finished', async () => {
    const wrapper = await mountLoadedTodayView();
    await submitPreparedEntry(wrapper);

    expect(createEntry).toHaveBeenCalledWith(
      'prepared',
      expect.objectContaining({ day: localDateString() })
    );
  });

  it('clicking Finish day only shows a confirmation and does not activate the mode', async () => {
    const wrapper = await mountLoadedTodayView();
    const tomorrow = nextLocalDateString(localDateString());

    await wrapper.find('[data-testid="finish-day-button"]').trigger('click');
    await flushPromises();

    const confirmation = wrapper.find('[data-testid="finish-day-confirmation"]');
    expect(confirmation.exists()).toBe(true);
    expect(confirmation.text()).toContain(tomorrow);
    expect(wrapper.find('[data-testid="day-finished-banner"]').exists()).toBe(false);
    expect(getEntries).not.toHaveBeenCalledWith(tomorrow);
  });

  it('renders icon-only confirm and cancel buttons with accessible labels in the finish-day confirmation', async () => {
    const wrapper = await mountLoadedTodayView();
    await wrapper.find('[data-testid="finish-day-button"]').trigger('click');

    const confirmButton = wrapper.find('[data-testid="confirm-finish-day-button"]');
    const cancelButton = wrapper.find('[data-testid="cancel-finish-day-button"]');
    expect(confirmButton.find('svg').exists()).toBe(true);
    expect(confirmButton.attributes('aria-label')).toBe('Confirm');
    expect(confirmButton.text()).toBe('');
    expect(cancelButton.find('svg').exists()).toBe(true);
    expect(cancelButton.attributes('aria-label')).toBe('Cancel');
    expect(cancelButton.text()).toBe('');
  });

  it('cancelling the confirmation restores the Finish day button without activating', async () => {
    const wrapper = await mountLoadedTodayView();

    await wrapper.find('[data-testid="finish-day-button"]').trigger('click');
    await wrapper.find('[data-testid="cancel-finish-day-button"]').trigger('click');
    await flushPromises();

    expect(wrapper.find('[data-testid="finish-day-confirmation"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="finish-day-button"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="day-finished-banner"]').exists()).toBe(false);
    expect(getEntries).not.toHaveBeenCalledWith(nextLocalDateString(localDateString()));
  });

  it('confirming finishes the day, re-queries entries for tomorrow and shows a banner with the target date', async () => {
    const wrapper = await mountLoadedTodayView();
    const tomorrow = nextLocalDateString(localDateString());

    await finishDayViaConfirmation(wrapper);

    expect(getEntries).toHaveBeenLastCalledWith(tomorrow);
    expect(wrapper.find('[data-testid="finish-day-confirmation"]').exists()).toBe(false);
    const banner = wrapper.find('[data-testid="day-finished-banner"]');
    expect(banner.exists()).toBe(true);
    expect(banner.text()).toContain(tomorrow);
    expect(wrapper.find('[data-testid="finish-day-button"]').exists()).toBe(false);
  });

  it('shows the summary of the effective (next) day while the day is finished', async () => {
    const tomorrow = nextLocalDateString(localDateString());
    vi.mocked(getEntries).mockResolvedValue([]);
    vi.mocked(getSummary).mockResolvedValue([
      { date: localDateString(), food: [{ description: 'Dry food', grams: 35 }], drink: [], snacks: [] },
      { date: tomorrow, food: [{ description: 'Wet food', grams: 70 }], drink: [], snacks: [] },
    ]);
    vi.mocked(getLabels).mockResolvedValue([]);
    const wrapper = mount(TodayView, {
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    await flushPromises();
    expect(wrapper.find('[data-testid="day-summary-calories"]').text()).toContain('123 kcal');

    await finishDayViaConfirmation(wrapper);

    expect(wrapper.find('[data-testid="day-summary-calories"]').text()).toContain('70 kcal');
  });

  it('sends tomorrow as the entry day while the day is finished', async () => {
    const wrapper = await mountLoadedTodayView();
    await finishDayViaConfirmation(wrapper);
    await submitPreparedEntry(wrapper);

    expect(createEntry).toHaveBeenCalledWith(
      'prepared',
      expect.objectContaining({ day: nextLocalDateString(localDateString()) })
    );
  });

  it('undo restores querying and logging for today', async () => {
    const wrapper = await mountLoadedTodayView();
    await finishDayViaConfirmation(wrapper);

    await wrapper.find('[data-testid="undo-finish-day-button"]').trigger('click');
    await flushPromises();

    expect(getEntries).toHaveBeenLastCalledWith(localDateString());
    expect(wrapper.find('[data-testid="day-finished-banner"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="finish-day-button"]').exists()).toBe(true);
  });

  it('shows a pending status on the prepared form while the entry is being saved, then success', async () => {
    const wrapper = await mountLoadedTodayView();
    const createEntryDeferred = createDeferred<Entry>();
    vi.mocked(createEntry).mockReturnValue(createEntryDeferred.promise);

    await openComposer(wrapper);
    await wrapper.find('[data-testid="kind-prepared-food"]').trigger('click');
    const preparedPanel = wrapper;
    await preparedPanel.find('[data-testid="description-input"]').setValue('Dry food');
    await preparedPanel.find('[data-testid="amount-input"]').setValue('50');
    await preparedPanel.find('form').trigger('submit.prevent');
    await nextTick();

    expect(wrapper.find('form').exists()).toBe(false);
    expect(wrapper.find('[data-testid="entries-header"] [data-testid="status-spinner"]').exists()).toBe(true);

    createEntryDeferred.resolve({
      id: '1',
      type: 'FOOD',
      description: 'Dry food',
      timestamp: new Date().toISOString(),
      role: 'prepared',
      nettoWeightGrams: 50,
    });
    await flushPromises();

    expect(wrapper.find('[data-testid="entries-header"] [data-testid="status-success"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="status-spinner"]').exists()).toBe(false);
  });

  it('folds snack calories from the summary into the day totals', async () => {
    vi.mocked(getEntries).mockResolvedValue([]);
    vi.mocked(getSummary).mockResolvedValue([
      {
        date: localDateString(),
        food: [],
        drink: [],
        snacks: [{ description: 'wątrobka', pieceCount: 2 }],
      },
    ]);
    vi.mocked(getLabels).mockResolvedValue([]);
    const wrapper = mount(TodayView, {
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    await flushPromises();

    expect(wrapper.find('[data-testid="day-summary-calories"]').text()).toContain('12 kcal');
  });

  it('submits a consumed snack entry with a pieceCount payload', async () => {
    vi.mocked(getEntries).mockResolvedValue([]);
    vi.mocked(getSummary).mockResolvedValue([]);
    vi.mocked(getLabels).mockResolvedValue([]);
    vi.mocked(createEntry).mockResolvedValue({
      id: '1',
      type: 'SNACK',
      description: 'wątrobka',
      timestamp: new Date().toISOString(),
      role: 'consumed',
      pieceCount: 1,
    });
    const wrapper = mount(TodayView, {
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    await flushPromises();

    await openComposer(wrapper);
    await wrapper.find('[data-testid="kind-snack"]').trigger('click');
    const consumedPanel = wrapper;
    await consumedPanel.findAll('[data-testid="item-chip"]').find((c) => c.text() === 'wątrobka')!.trigger('click');
    await consumedPanel.find('[data-testid="piece-count-input"]').setValue('1');
    await consumedPanel.find('form').trigger('submit.prevent');
    await flushPromises();

    expect(createEntry).toHaveBeenCalledWith(
      'consumed',
      expect.objectContaining({ type: 'SNACK', description: 'wątrobka', pieceCount: 1 })
    );
  });

  it('shows an error status on the consumed form when saving the entry fails', async () => {
    vi.mocked(getEntries).mockResolvedValue([]);
    vi.mocked(getSummary).mockResolvedValue([]);
    vi.mocked(getLabels).mockImplementation((type) =>
      Promise.resolve(type === 'FOOD' ? ['Dry food'] : [])
    );
    const wrapper = mount(TodayView, {
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    await flushPromises();
    vi.mocked(createEntry).mockRejectedValue(new Error('boom'));

    await openComposer(wrapper);
    await wrapper.find('[data-testid="kind-ate"]').trigger('click');
    const consumedPanel = wrapper;
    await consumedPanel.findAll('[data-testid="item-chip"]').find((c) => c.text() === 'Dry food')!.trigger('click');
    await consumedPanel.find('[data-testid="amount-input"]').setValue('50');
    await consumedPanel.find('form').trigger('submit.prevent');
    await flushPromises();

    expect(consumedPanel.find('[data-testid="status-error"]').exists()).toBe(true);
  });

  it('clears the status back to idle a couple seconds after it settles', async () => {
    vi.useFakeTimers();
    const wrapper = await mountLoadedTodayView();
    await submitPreparedEntry(wrapper);
    expect(wrapper.find('[data-testid="status-success"]').exists()).toBe(true);

    await vi.advanceTimersByTimeAsync(3000);
    await openComposer(wrapper);
    await wrapper.find('[data-testid="kind-prepared-food"]').trigger('click');

    expect(wrapper.find('[data-testid="status-success"]').exists()).toBe(false);
    vi.useRealTimers();
  });

  describe('toilet entries', () => {
    it('logs pee from the composer as an excreted entry for the effective day', async () => {
      const wrapper = await mountLoadedTodayView();
      vi.mocked(createEntry).mockResolvedValue({
        id: '1',
        type: 'PEE',
        description: '',
        timestamp: new Date().toISOString(),
        role: 'excreted',
      });
      await openComposer(wrapper);
      await wrapper.find('[data-testid="kind-pee"]').trigger('click');
      expect(createEntry).not.toHaveBeenCalled();
      await wrapper.find('form').trigger('submit.prevent');
      await flushPromises();

      expect(createEntry).toHaveBeenCalledWith(
        'excreted',
        expect.objectContaining({ type: 'PEE', description: '', day: localDateString() })
      );
    });

    it('lists the toilet entries of the day, oldest first, in the toilet form', async () => {
      vi.mocked(getEntries).mockResolvedValue([
        { id: '2', type: 'PEE', description: '', timestamp: new Date(2026, 2, 10, 11, 20).toISOString(), role: 'excreted' },
        { id: '3', type: 'FOOD', description: 'Dry food', timestamp: new Date(2026, 2, 10, 9, 0).toISOString(), role: 'prepared', nettoWeightGrams: 30 },
        { id: '1', type: 'POOP', description: '', timestamp: new Date(2026, 2, 10, 8, 5).toISOString(), role: 'excreted' },
      ]);
      vi.mocked(getSummary).mockResolvedValue([]);
      vi.mocked(getLabels).mockResolvedValue([]);
      const wrapper = mount(TodayView, { global: { stubs: { RouterLink: RouterLinkStub } } });
      await flushPromises();

      await openComposer(wrapper);
      await wrapper.find('[data-testid="kind-poop"]').trigger('click');
      const rows = wrapper.findAll('[data-testid="earlier-toilet"] li').map((li) => li.text());
      expect(rows).toHaveLength(2);
      expect(rows[0]).toContain('Poop');
      expect(rows[1]).toContain('Pee');
    });
  });

  it('links from the banner to the finished day detail page', async () => {
    const wrapper = await mountLoadedTodayView();
    await finishDayViaConfirmation(wrapper);

    const link = wrapper
      .findAllComponents(RouterLinkStub)
      .find((l) => l.attributes('data-testid') === 'finished-day-link');
    expect(link).toBeDefined();
    expect(link!.props('to')).toEqual({ name: 'day-detail', params: { date: localDateString() } });
  });
});
