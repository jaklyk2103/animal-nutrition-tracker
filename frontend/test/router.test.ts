import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ref } from 'vue';

const isAuthenticated = ref(false);

vi.mock('../src/auth/session', () => ({ isAuthenticated }));

describe('router auth guard', () => {
  beforeEach(() => {
    vi.resetModules();
    isAuthenticated.value = false;
  });

  it('redirects to login when unauthenticated', async () => {
    const { router } = await import('../src/router');
    await router.push('/history');
    await router.isReady();
    expect(router.currentRoute.value.name).toBe('login');
  });

  it('redirects to login when session dies while on another route', async () => {
    isAuthenticated.value = true;
    const { router } = await import('../src/router');
    await router.push('/history');
    await router.isReady();
    expect(router.currentRoute.value.name).toBe('history');

    isAuthenticated.value = false;
    await vi.waitFor(() => {
      expect(router.currentRoute.value.name).toBe('login');
    });
  });
});
