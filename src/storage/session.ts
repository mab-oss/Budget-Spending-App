import { keys, readJSON, removeKey, writeJSON } from './storage';

/**
 * One session at a time: either a backend session (token) or a demo account
 * (userId). Passwords are never saved here.
 */
export interface Session {
  userId?: string;
  token?: string;
}

export function loadSession(): Session {
  return readJSON<Session>(keys.session, {});
}

export function loadSessionUserId(): string | null {
  return loadSession().userId ?? null;
}

export function loadSessionToken(): string | null {
  return loadSession().token ?? null;
}

export function saveSession(userId: string): void {
  writeJSON<Session>(keys.session, { userId });
}

export function saveSessionToken(token: string): void {
  writeJSON<Session>(keys.session, { token });
}

export function clearSession(): void {
  removeKey(keys.session);
}
