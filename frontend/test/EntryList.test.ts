import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import EntryList from '../src/components/EntryList.vue';

const entries = [
  { id: '1', timestamp: '2026-07-27T09:00:00.000Z', stream: 'food-prepared', description: 'Pate', amountGrams: 50 },
  { id: '2', timestamp: '2026-07-27T10:00:00.000Z', stream: 'food-eaten', amountGrams: 30 },
];

describe('EntryList', () => {
  it('renders one row per entry with description when present', () => {
    const wrapper = mount(EntryList, { props: { entries } });
    const rows = wrapper.findAll('[data-testid="entry-row"]');
    expect(rows).toHaveLength(2);
    expect(rows[0].text()).toContain('Pate');
    expect(rows[0].text()).toContain('50g');
    expect(rows[1].text()).toContain('30g');
  });

  it('emits edit with the entry when its edit button is clicked', async () => {
    const wrapper = mount(EntryList, { props: { entries } });
    await wrapper.findAll('[data-testid="edit-button"]')[0].trigger('click');
    expect(wrapper.emitted('edit')?.[0]).toEqual([entries[0]]);
  });

  it('emits delete with stream and id when its delete button is clicked', async () => {
    const wrapper = mount(EntryList, { props: { entries } });
    await wrapper.findAll('[data-testid="delete-button"]')[1].trigger('click');
    expect(wrapper.emitted('delete')?.[0]).toEqual([{ stream: 'food-eaten', id: '2' }]);
  });
});
