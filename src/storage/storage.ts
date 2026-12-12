const PREFIX = 'budgetquest';
const VERSION = 1;

function namespaced(userId: string, name: string): string {
  return `${PREFIX}.${userId}.${name}.v${VERSION}`;
}

/**
 * The browser's localStorage, or on a phone the copy that expo-sqlite adds
 * (see native-local-storage.native.ts). null when neither is there.
 */
function store(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    return (globalThis as { localStorage?: Storage }).localStorage ?? null;
  } catch {
    return null;
  }
}

export function storageAvailable(): boolean {
  return store() !== null;
}

export function readJSON<T>(key: string, fallback: T): T {
  if (!storageAvailable()) {
    return fallback;
  }
  try {
    const raw = store()!.getItem(key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function writeJSON<T>(key: string, value: T): void {
  if (!storageAvailable()) {
    return;
  }
  try {
    store()!.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota or serialization errors in the demo app.
  }
}

export function removeKey(key: string): void {
  if (!storageAvailable()) {
    return;
  }
  try {
    store()!.removeItem(key);
  } catch {
    // Ignore storage errors in the demo app.
  }
}

export function hasKey(key: string): boolean {
  if (!storageAvailable()) {
    return false;
  }
  try {
    return store()!.getItem(key) !== null;
  } catch {
    return false;
  }
}

export const keys = {
  session: `${PREFIX}.session.v${VERSION}`,
  settings: (userId: string) => namespaced(userId, 'settings'),
  checkins: (userId: string) => namespaced(userId, 'checkins'),
  rewards: (userId: string) => namespaced(userId, 'rewards'),
  spending: (userId: string) => namespaced(userId, 'spending'),
  quest: (userId: string) => namespaced(userId, 'quest'),
  gettingStartedHidden: (userId: string) =>
    namespaced(userId, 'gettingStartedHidden'),
};
