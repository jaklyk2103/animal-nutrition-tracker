import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import SkeletonBlock from '../src/components/SkeletonBlock.vue';

describe('SkeletonBlock', () => {
  it('applies default width, height, and rounded styles', () => {
    const wrapper = mount(SkeletonBlock);
    const el = wrapper.find('[data-testid="skeleton-block"]');
    expect(el.exists()).toBe(true);
    expect(el.classes()).toContain('skeleton');
    expect(el.attributes('style')).toContain('width: 100%');
    expect(el.attributes('style')).toContain('height: 1rem');
    expect(el.attributes('style')).toContain('border-radius: 0.375rem');
  });

  it('applies custom width, height, and rounded props', () => {
    const wrapper = mount(SkeletonBlock, {
      props: { width: '40%', height: '2rem', rounded: '9999px' },
    });
    const el = wrapper.find('[data-testid="skeleton-block"]');
    expect(el.attributes('style')).toContain('width: 40%');
    expect(el.attributes('style')).toContain('height: 2rem');
    expect(el.attributes('style')).toContain('border-radius: 9999px');
  });

  it('forwards a passed-in data-testid to the root element', () => {
    const wrapper = mount(SkeletonBlock, {
      attrs: { 'data-testid': 'custom-skeleton' },
    });
    expect(wrapper.find('[data-testid="custom-skeleton"]').exists()).toBe(true);
  });
});
