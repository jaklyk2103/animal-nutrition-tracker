import { describe, it, expect, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { ref } from 'vue';
import App from '../src/App.vue';

const routeName = ref('today');
vi.mock('vue-router', () => ({ useRoute: () => ({ name: routeName.value }) }));

describe('App', () => {
  it('renders the AppShell chrome around the router view', () => {
    routeName.value = 'today';
    const wrapper = mount(App, {
      global: { stubs: { AppShell: true, RouterView: true } },
    });
    expect(wrapper.findComponent({ name: 'AppShell' }).exists()).toBe(true);
  });
});
