/**
 * Shared HTTP client: every request to the backend goes through here.
 * - automatically adds the login token (Authorization: Bearer …);
 * - turns an error response into an ApiError with the message returned by the backend;
 * - if the backend answers 401 (session expired), tells the application to go back to the login.
 *
 * Each feature has its own service file (e.g. authService.ts) that uses api().
 */
import { readToken } from '@/shared/auth/session';

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api';

/** Event sent when the session is no longer valid (listened to by AuthProvider). */
export const SESSION_EXPIRED_EVENT = 'mersoullina:session-expiree';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** Sends the request with the token and translates the errors. Shared by api() and apiFile(). */
async function send(path: string, options: RequestInit): Promise<Response> {
  const token = readToken();
  // For a file upload (FormData), the browser sets the Content-Type itself.
  const isForm = options.body instanceof FormData;
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        ...(isForm ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
  } catch {
    throw new ApiError('Le serveur ne répond pas. Vérifiez que le backend est lancé.', 0);
  }

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    // Validation errors return a list of messages: we keep the first one.
    const message = Array.isArray(payload.message) ? payload.message[0] : payload.message;
    if (response.status === 401 && token) {
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    }
    throw new ApiError(message ?? `Erreur ${response.status}`, response.status);
  }
  return response;
}

/** Call that returns JSON (the vast majority of cases). */
export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await send(path, options);
  return response.json() as Promise<T>;
}

/** Call that returns a file (e.g. a photo): to display with URL.createObjectURL(). */
export async function apiFile(path: string): Promise<Blob> {
  const response = await send(path, {});
  return response.blob();
}
