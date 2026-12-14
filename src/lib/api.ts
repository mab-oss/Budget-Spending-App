import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { loadSessionToken } from '@/storage/session';

/**
 * Where the backend runs. In the browser it is on this computer (localhost).
 * On a phone, localhost would mean the phone itself, so it uses the laptop's
 * Wi-Fi address, the same one Expo Go used to load the app (hostUri).
 */
export function apiBaseUrl(hostUri: string | null | undefined, os: string): string {
  const laptop = hostUri?.split(':')[0];
  if (os !== 'web' && laptop) {
    return `http://${laptop}:3000/api`;
  }
  return 'http://localhost:3000/api';
}

/**
 * The online backend, if there is one:
 * - EXPO_PUBLIC_API_URL in the main folder's .env (used by Expo Go on any phone)
 * - or, for the web app opened from the online link, the same address it came from
 */
function onlineBaseUrl(): string | null {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const { hostname, origin } = window.location;
    if (hostname !== 'localhost' && hostname !== '127.0.0.1') {
      return `${origin}/api`;
    }
  }
  return null;
}

export const API_BASE_URL =
  onlineBaseUrl() ?? apiBaseUrl(Constants.expoConfig?.hostUri, Platform.OS);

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
