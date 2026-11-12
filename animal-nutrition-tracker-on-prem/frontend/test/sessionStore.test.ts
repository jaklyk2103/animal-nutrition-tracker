import { beforeEach, describe, expect, it } from 'vitest';
import { SESSION_STORAGE_KEY, clearSession, loadSession, saveSession } from '../src/auth/sessionStore';

describe('sessionStore', () => {
  beforeEach(() => localStorage.clear());

  it('returns null when nothing is stored', () => {
    expect(loadSession()).toBeNull();
  });

  it('round-trips the tokens', () => {
    saveSession({ token: 'access', refreshToken: 'refresh', idToken: 'id' });
    expect(loadSession()).toEqual({ token: 'access', refreshToken: 'refresh', idToken: 'id' });
  });

  it('does not store a session without both tokens', () => {
    saveSession({ token: 'access' });
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
  });

  it('ignores corrupt or incomplete stored data', () => {
    localStorage.setItem(SESSION_STORAGE_KEY, 'not json');
    expect(loadSession()).toBeNull();
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ token: 'access' }));
    expect(loadSession()).toBeNull();
  });

  it('clears the stored session', () => {
    saveSession({ token: 'access', refreshToken: 'refresh' });
    clearSession();
    expect(loadSession()).toBeNull();
  });
});
