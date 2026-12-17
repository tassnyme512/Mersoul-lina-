/**
 * Storage of the login token in the browser.
 * - "Stay signed in on this computer" checked: localStorage (the token survives closing the browser).
 * - Not checked: sessionStorage (the token disappears when the tab is closed).
 * In both cases, the token expires after 8 hours on the server side anyway.
 */
const KEY = 'mersoullina.jeton';

export function readToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return sessionStorage.getItem(KEY) ?? localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function saveToken(token: string, staySignedIn: boolean): void {
  try {
    clearToken();
    (staySignedIn ? localStorage : sessionStorage).setItem(KEY, token);
  } catch {
    // Storage unavailable (strict private browsing): the session only lasts as long as the page.
  }
}

export function clearToken(): void {
  try {
    sessionStorage.removeItem(KEY);
    localStorage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}
