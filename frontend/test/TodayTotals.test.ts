import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import TodayTotals from '../src/components/TodayTotals.vue';

describe('TodayTotals', () => {
  it('renders both totals in grams', () => {
    const wrapper = mount(TodayTotals, { props: { foodConsumedGrams: 120, drinkConsumedGrams: 80 } });
    expect(wrapper.text()).toContain('Food consumed today: 120g');
    expect(wrapper.text()).toContain('Drink consumed today: 80g');
  });
});
