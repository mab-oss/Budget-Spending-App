import { loadSessionToken } from '@/storage/session';

/** Where the backend in the `backend` folder runs by default. */
export const API_BASE_URL = 'http://localhost:3000/api';

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
}

function errorFrom(data: unknown): string {
  if (typeof data === 'object' && data !== null && 'error' in data) {
    const message = (data as { error: unknown }).error;
    if (typeof message === 'string' && message) {
      return message;
    }
  }
  return 'Something went wrong.';
}

/**
 * Calls the backend. Sends the saved token when there is one, and throws an
 * ApiError with the backend's error message (or "Cannot reach the server.")
 * when the request fails.
 */
export async function apiRequest<T>(
  path: string,
  { method = 'GET', body }: RequestOptions = {},
): Promise<T> {
  const token = loadSessionToken();
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server.');
  }

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    // The backend sends JSON, but a proxy or an outage may not.
  }

  if (!response.ok) {
    throw new ApiError(response.status, errorFrom(data));
  }
  return data as T;
}
