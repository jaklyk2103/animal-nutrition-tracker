import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import TodayTotals from '../src/components/TodayTotals.vue';

describe('TodayTotals', () => {
  it('renders both totals in grams', () => {
    const wrapper = mount(TodayTotals, { props: { foodEatenGrams: 120, fluidDrunkGrams: 80 } });
    expect(wrapper.text()).toContain('Food eaten today: 120g');
    expect(wrapper.text()).toContain('Fluids drunk today: 80g');
  });
});
