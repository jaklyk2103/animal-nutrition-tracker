import { describe, it, expect } from 'vitest';
import { mount, RouterLinkStub } from '@vue/test-utils';
import DaySummary from '../src/components/DaySummary.vue';

describe('DaySummary', () => {
  it('renders label/amount lines for both food and drink', () => {
    const wrapper = mount(DaySummary, {
      props: {
        food: [
          { description: 'Dry food', grams: 35 },
          { description: 'Wet food', grams: 70 },
        ],
        drink: [{ description: 'Water', grams: 120 }],
      },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    expect(wrapper.find('[data-testid="day-summary-food"]').text()).toContain('Dry food — 35g');
    expect(wrapper.find('[data-testid="day-summary-food"]').text()).toContain('Wet food — 70g');
    expect(wrapper.find('[data-testid="day-summary-drink"]').text()).toContain('Water — 120g');
  });

  it('shows "None logged" for an empty type', () => {
    const wrapper = mount(DaySummary, {
      props: { food: [{ description: 'Dry food', grams: 10 }], drink: [] },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    expect(wrapper.find('[data-testid="day-summary-drink"]').text()).toContain('None logged');
  });

  it('renders the whole card as a link to the day detail page when date is provided', () => {
    const wrapper = mount(DaySummary, {
      props: { food: [{ description: 'Dry food', grams: 10 }], drink: [], date: '2026-07-28' },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    const card = wrapper.find('[data-testid="day-summary"]');
    const link = wrapper.findComponent(RouterLinkStub);
    expect(link.exists()).toBe(true);
    expect(link.attributes('data-testid')).toBe('day-summary');
    expect(link.props('to')).toEqual({ name: 'day-detail', params: { date: '2026-07-28' } });
    expect(card.text()).toContain('2026-07-28');
    expect(card.text()).toContain('Dry food');
  });

  it('renders the card as a plain element without a link when date is omitted', () => {
    const wrapper = mount(DaySummary, {
      props: { food: [], drink: [] },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    expect(wrapper.find('[data-testid="day-summary"]').exists()).toBe(true);
    expect(wrapper.findComponent(RouterLinkStub).exists()).toBe(false);
  });

  it('defaults food and drink to empty arrays when omitted', () => {
    const wrapper = mount(DaySummary, {
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    expect(wrapper.find('[data-testid="day-summary-food"]').text()).toContain('None logged');
    expect(wrapper.find('[data-testid="day-summary-drink"]').text()).toContain('None logged');
  });

  it('renders skeleton placeholders instead of food/drink lines when loading is true', () => {
    const wrapper = mount(DaySummary, {
      props: { loading: true },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    expect(wrapper.find('[data-testid="day-summary-food"]').text()).toContain('Food');
    expect(wrapper.find('[data-testid="day-summary-drink"]').text()).toContain('Drink');
    expect(wrapper.findAll('[data-testid="day-summary-food-skeleton"]')).toHaveLength(2);
    expect(wrapper.findAll('[data-testid="day-summary-drink-skeleton"]')).toHaveLength(2);
    expect(wrapper.text()).not.toContain('None logged');
  });

  it('does not render a date skeleton when loading is true and no date is provided', () => {
    const wrapper = mount(DaySummary, {
      props: { loading: true },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    expect(wrapper.find('[data-testid="day-summary-date-skeleton"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="day-summary-date-link"]').exists()).toBe(false);
  });

  it('renders real content, not skeletons, when loading is false (default)', () => {
    const wrapper = mount(DaySummary, {
      props: { food: [{ description: 'Dry food', grams: 10 }], drink: [] },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    expect(wrapper.find('[data-testid="day-summary-food-skeleton"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="day-summary-drink-skeleton"]').exists()).toBe(false);
  });

  it('does not render the totals toggle when showTotals is not set', () => {
    const wrapper = mount(DaySummary, {
      props: { food: [{ description: 'Dry food', grams: 10 }], drink: [] },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    expect(wrapper.find('[data-testid="day-summary-totals-toggle"]').exists()).toBe(false);
  });

  it('does not render the totals toggle when there are no entries', () => {
    const wrapper = mount(DaySummary, {
      props: { food: [], drink: [], showTotals: true },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    expect(wrapper.find('[data-testid="day-summary-totals-toggle"]').exists()).toBe(false);
  });

  it('renders the totals toggle when only snacks are logged', () => {
    const wrapper = mount(DaySummary, {
      props: { food: [], drink: [], snacks: [{ description: 'wątrobka', pieceCount: 1 }], showTotals: true },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    expect(wrapper.find('[data-testid="day-summary-totals-toggle"]').exists()).toBe(true);
  });

  it('keeps the totals section collapsed until the toggle is clicked', async () => {
    const wrapper = mount(DaySummary, {
      props: {
        food: [{ description: 'Sucha karma', grams: 50 }],
        drink: [],
        showTotals: true,
      },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    expect(wrapper.find('[data-testid="day-summary-totals"]').exists()).toBe(false);
    await wrapper.find('[data-testid="day-summary-totals-toggle"]').trigger('click');
    expect(wrapper.find('[data-testid="day-summary-totals"]').exists()).toBe(true);
  });

  it('collapses the totals section when clicking anywhere in the expanded body, not just the toggle', async () => {
    const wrapper = mount(DaySummary, {
      props: {
        food: [{ description: 'Sucha karma', grams: 50 }],
        drink: [],
        showTotals: true,
      },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    await wrapper.find('[data-testid="day-summary-totals-toggle"]').trigger('click');
    expect(wrapper.find('[data-testid="day-summary-totals"]').exists()).toBe(true);

    await wrapper.find('[data-testid="day-summary-totals"]').trigger('click');
    expect(wrapper.find('[data-testid="day-summary-totals"]').exists()).toBe(false);
  });

  it('groups entries by keyword and sums their grams', async () => {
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
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    await wrapper.find('[data-testid="day-summary-totals-toggle"]').trigger('click');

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

  it('shows a calories and fluids summary at the bottom of the expanded totals', async () => {
    const wrapper = mount(DaySummary, {
      props: {
        food: [{ description: 'Sucha karma', grams: 100 }],
        drink: [{ description: 'Woda', grams: 50 }],
        showTotals: true,
      },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    await wrapper.find('[data-testid="day-summary-totals-toggle"]').trigger('click');

    const nutrition = wrapper.find('[data-testid="day-summary-nutrition"]').text();
    expect(nutrition).toContain('Calories: 350 kcal');
    expect(nutrition).toContain('Fluids: 56 ml');
  });

  it('folds snack kcal into the calories total', async () => {
    const wrapper = mount(DaySummary, {
      props: {
        food: [{ description: 'Sucha karma', grams: 100 }],
        drink: [],
        snacks: [{ description: 'wątrobka', pieceCount: 2 }],
        showTotals: true,
      },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    await wrapper.find('[data-testid="day-summary-totals-toggle"]').trigger('click');

    const nutrition = wrapper.find('[data-testid="day-summary-nutrition"]').text();
    expect(nutrition).toContain('Calories: 362 kcal');
  });

  it('shows a Snacks — Xkcal row in the food totals when snacks are logged', async () => {
    const wrapper = mount(DaySummary, {
      props: {
        food: [],
        drink: [],
        snacks: [
          { description: 'wątrobka', pieceCount: 1 },
          { description: 'dentabite', pieceCount: 3 },
        ],
        showTotals: true,
      },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    await wrapper.find('[data-testid="day-summary-totals-toggle"]').trigger('click');

    const foodTotals = wrapper.find('[data-testid="day-summary-totals-food"]').text();
    expect(foodTotals).toContain('Snacks — 12kcal');
  });

  it('does not show a snacks row in the food totals when no snacks are logged', async () => {
    const wrapper = mount(DaySummary, {
      props: {
        food: [{ description: 'Sucha karma', grams: 100 }],
        drink: [],
        showTotals: true,
      },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    await wrapper.find('[data-testid="day-summary-totals-toggle"]').trigger('click');

    expect(wrapper.find('[data-testid="day-summary-totals-food"]').text()).not.toContain('Snacks');
  });
});
