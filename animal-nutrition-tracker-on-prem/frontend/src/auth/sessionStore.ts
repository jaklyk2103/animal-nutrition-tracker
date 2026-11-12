export const SESSION_STORAGE_KEY = 'animal-nutrition-tracker:session';

export interface StoredSession {
  token: string;
  refreshToken: string;
  idToken?: string;
}

interface TokenSource {
  token?: string;
  refreshToken?: string;
  idToken?: string;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

export function loadSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed: Record<string, unknown> = JSON.parse(raw);
    if (!isNonEmptyString(parsed.token) || !isNonEmptyString(parsed.refreshToken)) return null;
    return {
      token: parsed.token,
      refreshToken: parsed.refreshToken,
      ...(isNonEmptyString(parsed.idToken) ? { idToken: parsed.idToken } : {}),
    };
  } catch {
    return null;
  }
}

export function saveSession(source: TokenSource): void {
  if (!source.token || !source.refreshToken) return;
  const session: StoredSession = {
    token: source.token,
    refreshToken: source.refreshToken,
    ...(source.idToken ? { idToken: source.idToken } : {}),
  };
  try {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Storage can be unavailable (private mode, quota); the session then lasts until the page closes.
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Nothing to clear when storage is unavailable.
  }
}
