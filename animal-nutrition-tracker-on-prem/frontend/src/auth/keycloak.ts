import Keycloak from 'keycloak-js';
import { clearSession, loadSession, saveSession, type StoredSession } from './sessionStore';

const TOKEN_MIN_VALIDITY_SECONDS = 30;

let keycloakInstance: Keycloak | undefined;

function createKeycloak(): Keycloak {
  return new Keycloak({
    url: import.meta.env.VITE_KEYCLOAK_URL,
    realm: import.meta.env.VITE_KEYCLOAK_REALM,
    clientId: import.meta.env.VITE_KEYCLOAK_CLIENT_ID,
  });
}

const INIT_OPTIONS = {
  pkceMethod: 'S256',
  checkLoginIframe: false,
  scope: 'offline_access',
} as const;

// Keycloak rejects a refresh with HTTP 400 only when the refresh token is really dead.
// Anything else (offline, server down, timeout) says nothing about the session, so keep it.
function isSessionRejected(error: unknown): boolean {
  const response = (error as { response?: { status?: number } } | undefined)?.response;
  return response?.status === 400;
}

async function restoreSession(keycloak: Keycloak, stored: StoredSession): Promise<void> {
  try {
    // No `onLoad`: a failed refresh must throw here instead of redirecting to the login page.
    await keycloak.init({ ...INIT_OPTIONS, ...stored });
  } catch (error) {
    if (isSessionRejected(error)) {
      clearSession();
      await keycloak.login();
    }
    // Otherwise the stored tokens stay loaded, so the app opens and refreshes once back online.
  }
}

/** Signs the user in (redirecting to Keycloak when there is no session) before the app starts. */
export async function initAuth(): Promise<void> {
  const keycloak = createKeycloak();
  const persist = () => saveSession(keycloak);
  keycloak.onAuthSuccess = persist;
  keycloak.onAuthRefreshSuccess = persist;
  keycloak.onAuthLogout = clearSession;
  const stored = loadSession();
  if (stored) {
    await restoreSession(keycloak, stored);
  } else {
    await keycloak.init({ onLoad: 'login-required', ...INIT_OPTIONS });
  }
  keycloakInstance = keycloak;
}

/** Returns a valid access token, refreshing it when it is close to expiry or when `forceRefresh` is set. */
export async function getAccessToken(forceRefresh = false): Promise<string | null> {
  const keycloak = keycloakInstance;
  if (!keycloak) return null;
  try {
    await keycloak.updateToken(forceRefresh ? -1 : TOKEN_MIN_VALIDITY_SECONDS);
  } catch (error) {
    if (isSessionRejected(error)) return null;
  }
  return keycloak.token ?? null;
}

export function logout(): void {
  clearSession();
  void keycloakInstance?.logout({ redirectUri: window.location.origin });
}

/** The signed-in user's email, lower-cased like the backend stores it. */
export function currentEmail(): string | null {
  const email = keycloakInstance?.tokenParsed?.email;
  return typeof email === 'string' ? email.toLowerCase() : null;
}
