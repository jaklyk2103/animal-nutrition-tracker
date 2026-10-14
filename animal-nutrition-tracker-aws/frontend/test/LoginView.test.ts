import { describe, it, expect, vi, afterEach } from 'vitest';
import { mount } from '@vue/test-utils';
import LoginView from '../src/views/LoginView.vue';

const push = vi.fn();
vi.mock('vue-router', () => ({ useRouter: () => ({ push }) }));

const login = vi.fn();
vi.mock('../src/auth/session', () => ({ login: (...args: unknown[]) => login(...args) }));

describe('LoginView', () => {
  afterEach(() => {
    login.mockReset();
    push.mockReset();
  });

  it('logs in and navigates to today on success', async () => {
    login.mockResolvedValue(undefined);
    const wrapper = mount(LoginView);
    await wrapper.find('[data-testid="login-username"]').setValue('jakub');
    await wrapper.find('[data-testid="login-password"]').setValue('devpass');
    await wrapper.find('form').trigger('submit.prevent');
    await Promise.resolve();
    expect(login).toHaveBeenCalledWith('jakub', 'devpass');
    expect(push).toHaveBeenCalledWith({ name: 'today' });
  });

  it('shows an error message when login fails', async () => {
    login.mockRejectedValue(new Error('nope'));
    const wrapper = mount(LoginView);
    await wrapper.find('[data-testid="login-username"]').setValue('jakub');
    await wrapper.find('[data-testid="login-password"]').setValue('wrong');
    await wrapper.find('form').trigger('submit.prevent');
    await Promise.resolve();
    await Promise.resolve();
    expect(wrapper.find('[data-testid="login-error"]').exists()).toBe(true);
    expect(push).not.toHaveBeenCalled();
  });
});
