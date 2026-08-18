import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/auth/session', () => ({ isAuthenticated: { value: false } }));

describe('router auth guard', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('redirects to login when unauthenticated', async () => {
    const { router } = await import('../src/router');
    await router.push('/history');
    await router.isReady();
    expect(router.currentRoute.value.name).toBe('login');
  });
});
