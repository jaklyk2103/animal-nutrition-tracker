import { computed, ref } from 'vue';
import { AuthRejectedError, type AuthBackend, type AuthTokens } from './types';
import { cognitoAuth } from './cognitoAuth';
import { localAuth } from './localAuth';

const STORAGE_KEY = 'animal-nutrition-tracker:auth';
const REFRESH_MARGIN_MS = 60_000;

const backend: AuthBackend = import.meta.env.VITE_AUTH_MODE === 'local' ? localAuth : cognitoAuth;

function loadTokens(): AuthTokens | null {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthTokens;
  } catch {
    return null;
  }
}

const tokens = ref<AuthTokens | null>(loadTokens());

export const isAuthenticated = computed(() => tokens.value !== null);

function saveTokens(next: AuthTokens | null): void {
  tokens.value = next;
  if (next) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } else {
    localStorage.removeItem(STORAGE_KEY);
  }
}

export async function login(username: string, password: string): Promise<void> {
  saveTokens(await backend.login(username, password));
}

export function logout(): void {
  saveTokens(null);
}

export async function getIdToken(forceRefresh = false): Promise<string | null> {
  const current = tokens.value;
  if (!current) return null;
  if (!forceRefresh && current.expiresAt - Date.now() > REFRESH_MARGIN_MS) {
    return current.idToken;
  }
  try {
    const refreshed = await backend.refresh(current.refreshToken);
    saveTokens(refreshed);
    return refreshed.idToken;
  } catch (err) {
    if (err instanceof AuthRejectedError) {
      saveTokens(null);
    }
    return null;
  }
}
