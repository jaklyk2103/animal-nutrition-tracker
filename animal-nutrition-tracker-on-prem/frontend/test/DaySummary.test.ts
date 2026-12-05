import { describe, it, expect } from 'vitest';
import { mount, RouterLinkStub } from '@vue/test-utils';
import DaySummary from '../src/components/DaySummary.vue';

const global = { stubs: { RouterLink: RouterLinkStub } };
const toggle = '[data-testid="day-summary-totals-toggle"]';
const dry = (grams: number) => ({ description: 'Sucha karma', grams });

describe('DaySummary', () => {
  it('shows calories and fluids as stats, without a snack stat', () => {
    const wrapper = mount(DaySummary, {
      props: {
        food: [dry(100)],
        drink: [{ description: 'Woda', grams: 50 }],
        snacks: [
          { description: 'wątrobka', pieceCount: 2 },
          { description: 'dentabite', pieceCount: 1 },
        ],
      },
      global,
    });
    expect(wrapper.find('[data-testid="day-summary-calories"]').text()).toContain('Calories');
    expect(wrapper.find('[data-testid="day-summary-calories"]').text()).toContain('kcal');
    expect(wrapper.find('[data-testid="day-summary-fluids"]').text()).toContain('56 ml');
    expect(wrapper.find('[data-testid="day-summary-snacks"]').exists()).toBe(false);
  });

  it('folds snack kcal into the calories stat', () => {
    const wrapper = mount(DaySummary, {
      props: { food: [dry(100)], snacks: [{ description: 'wątrobka', pieceCount: 2 }] },
      global,
    });
    expect(wrapper.find('[data-testid="day-summary-calories"]').text()).toContain('362 kcal');
  });

  it('lists food by type in the expanded totals', async () => {
    const wrapper = mount(DaySummary, {
      props: { food: [{ description: 'mix 50/40/30', grams: 120 }], showTotals: true },
      global,
    });
    await wrapper.find(toggle).trigger('click');
    expect(wrapper.find('[data-testid="day-summary-food"]').text()).toContain('Mix (Dry 30 · Wet 50 · Water 40) — 120g');
  });

  it('shows zeros instead of "None logged" when nothing is logged', () => {
    const wrapper = mount(DaySummary, { global });
    expect(wrapper.find('[data-testid="day-summary-calories"]').text()).toContain('0 kcal');
    expect(wrapper.find('[data-testid="day-summary-fluids"]').text()).toContain('0 ml');
  });

  it('renders a link to the day detail page only when a date is provided', () => {
    const withDate = mount(DaySummary, { props: { date: '2026-07-28' }, global });
    const link = withDate.findComponent(RouterLinkStub);
    expect(link.attributes('data-testid')).toBe('day-summary-date-link');
    expect(link.props('to')).toEqual({ name: 'day-detail', params: { date: '2026-07-28' } });
    expect(withDate.text()).toContain('2026-07-28');

    const withoutDate = mount(DaySummary, { global });
    expect(withoutDate.findComponent(RouterLinkStub).exists()).toBe(false);
  });

  it('renders skeleton stats instead of values while loading', () => {
    const wrapper = mount(DaySummary, { props: { loading: true, showTotals: true }, global });
    expect(wrapper.findAll('[data-testid="day-summary-stat-skeleton"]')).toHaveLength(2);
    expect(wrapper.find('[data-testid="day-summary-calories"]').text()).toContain('Calories');
    expect(wrapper.find('[data-testid="day-summary-calories"]').text()).not.toContain('kcal');
    expect(wrapper.find('button').exists()).toBe(false);
  });

  it('renders real values, not skeletons, when loading is false (default)', () => {
    const wrapper = mount(DaySummary, { props: { food: [dry(10)] }, global });
    expect(wrapper.find('[data-testid="day-summary-stat-skeleton"]').exists()).toBe(false);
  });

  it('is not expandable when showTotals is not set', () => {
    const wrapper = mount(DaySummary, { props: { food: [dry(10)] }, global });
    expect(wrapper.find('button').exists()).toBe(false);
  });

  it('is not expandable when there is nothing logged', () => {
    const wrapper = mount(DaySummary, { props: { showTotals: true }, global });
    expect(wrapper.find('button').exists()).toBe(false);
  });

  it('is expandable when only snacks are logged', () => {
    const wrapper = mount(DaySummary, {
      props: { snacks: [{ description: 'wątrobka', pieceCount: 1 }], showTotals: true },
      global,
    });
    expect(wrapper.find(toggle).element.tagName).toBe('BUTTON');
  });

  it('keeps the details collapsed until the stats are clicked, and exposes the state', async () => {
    const wrapper = mount(DaySummary, { props: { food: [dry(50)], showTotals: true }, global });
    expect(wrapper.find('[data-testid="day-summary-totals"]').exists()).toBe(false);
    expect(wrapper.find(toggle).attributes('aria-expanded')).toBe('false');

    await wrapper.find(toggle).trigger('click');
    expect(wrapper.find('[data-testid="day-summary-totals"]').exists()).toBe(true);
    expect(wrapper.find(toggle).attributes('aria-expanded')).toBe('true');
  });

  it('collapses again when the expanded details are clicked', async () => {
    const wrapper = mount(DaySummary, { props: { food: [dry(50)], showTotals: true }, global });
    await wrapper.find(toggle).trigger('click');
    await wrapper.find('[data-testid="day-summary-totals"]').trigger('click');
    expect(wrapper.find('[data-testid="day-summary-totals"]').exists()).toBe(false);
  });

  it('lists the amount per label for food and drink when expanded', async () => {
    const wrapper = mount(DaySummary, {
      props: {
        food: [dry(35), { description: 'Wet food', grams: 70 }],
        drink: [{ description: 'Water', grams: 120 }],
        showTotals: true,
      },
      global,
    });
    await wrapper.find(toggle).trigger('click');
    expect(wrapper.find('[data-testid="day-summary-food"]').text()).toContain('Sucha karma — 35g');
    expect(wrapper.find('[data-testid="day-summary-food"]').text()).toContain('Wet food — 70g');
    expect(wrapper.find('[data-testid="day-summary-drink"]').text()).toContain('Water — 120g');
  });

  it('shows "None logged" for an empty type when expanded', async () => {
    const wrapper = mount(DaySummary, { props: { food: [dry(10)], drink: [], showTotals: true }, global });
    await wrapper.find(toggle).trigger('click');
    expect(wrapper.find('[data-testid="day-summary-drink"]').text()).toContain('None logged');
  });

  it('groups entries by keyword and sums their grams in the category totals', async () => {
    const wrapper = mount(DaySummary, {
      props: {
        food: [
          { description: 'Sucha karma A', grams: 30 },
          { description: 'Dry snack', grams: 20 },
          { description: 'Mokra karma', grams: 40 },
          { description: 'Chicken treat', grams: 15 },
        ],
        drink: [
          { description: 'Woda z kranu', grams: 100 },
          { description: 'Bone broth', grams: 25 },
        ],
        showTotals: true,
      },
      global,
    });
    await wrapper.find(toggle).trigger('click');

    const foodTotals = wrapper.find('[data-testid="day-summary-totals-food"]').text();
    expect(foodTotals).toContain('Dry food — 50g');
    expect(foodTotals).toContain('Wet food — 40g');
    expect(foodTotals).toContain('Chicken treat — 15g');
    expect(foodTotals).not.toContain('Mix');
    expect(foodTotals).not.toContain('Water');

    const drinkTotals = wrapper.find('[data-testid="day-summary-totals-drink"]').text();
    expect(drinkTotals).toContain('Water — 100g');
    expect(drinkTotals).toContain('Bone broth — 25g');
  });

  it('shows a Snacks — Xkcal row in the food totals when snacks are logged', async () => {
    const wrapper = mount(DaySummary, {
      props: {
        snacks: [
          { description: 'wątrobka', pieceCount: 1 },
          { description: 'dentabite', pieceCount: 3 },
        ],
        showTotals: true,
      },
      global,
    });
    await wrapper.find(toggle).trigger('click');
    expect(wrapper.find('[data-testid="day-summary-totals-food"]').text()).toContain('Snacks — 12kcal');
  });

  it('does not show a snacks row in the food totals when no snacks are logged', async () => {
    const wrapper = mount(DaySummary, { props: { food: [dry(100)], showTotals: true }, global });
    await wrapper.find(toggle).trigger('click');
    expect(wrapper.find('[data-testid="day-summary-totals-food"]').text()).not.toContain('Snacks');
  });
});
