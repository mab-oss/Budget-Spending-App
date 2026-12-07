import type { CategoryAmounts, SpendingEntry } from '@/types';
import { keys, readJSON, removeKey, writeJSON } from './storage';

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `entry-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function loadSpendingEntries(userId: string): SpendingEntry[] {
  const entries = readJSON<SpendingEntry[]>(keys.spending(userId), []);
  return [...entries].sort((a, b) =>
    a.dateKey < b.dateKey ? 1 : a.dateKey > b.dateKey ? -1 : 0,
  );
}

export function saveSpendingEntries(userId: string, entries: SpendingEntry[]): void {
  writeJSON(keys.spending(userId), entries);
}

export function findEntryByDate(userId: string, dateKey: string): SpendingEntry | null {
  return loadSpendingEntries(userId).find((entry) => entry.dateKey === dateKey) ?? null;
}

export function upsertSpendingEntry(
  userId: string,
  dateKey: string,
  amounts: CategoryAmounts,
  totalCents: number,
): SpendingEntry {
  const existing = loadSpendingEntries(userId);
  const index = existing.findIndex((entry) => entry.dateKey === dateKey);
  const now = new Date().toISOString();
  const saved: SpendingEntry = {
    id: index >= 0 ? existing[index].id : makeId(),
    dateKey,
    amounts,
    totalCents,
    createdAt: index >= 0 ? existing[index].createdAt : now,
    updatedAt: now,
  };
  const next =
    index >= 0 ? existing.map((entry, i) => (i === index ? saved : entry)) : [...existing, saved];
  saveSpendingEntries(userId, next);
  return saved;
}

export function clearSpendingEntries(userId: string): void {
  removeKey(keys.spending(userId));
}
