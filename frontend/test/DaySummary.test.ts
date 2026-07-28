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

  it('renders a date link when date is provided', () => {
    const wrapper = mount(DaySummary, {
      props: { food: [], drink: [], date: '2026-07-28' },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    expect(wrapper.find('[data-testid="day-summary-date-link"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="day-summary-date-link"]').text()).toBe('2026-07-28');
  });

  it('does not render a date link when date is omitted', () => {
    const wrapper = mount(DaySummary, {
      props: { food: [], drink: [] },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    expect(wrapper.find('[data-testid="day-summary-date-link"]').exists()).toBe(false);
  });

  it('defaults food and drink to empty arrays when omitted', () => {
    const wrapper = mount(DaySummary, {
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    expect(wrapper.find('[data-testid="day-summary-food"]').text()).toContain('None logged');
    expect(wrapper.find('[data-testid="day-summary-drink"]').text()).toContain('None logged');
  });
});
