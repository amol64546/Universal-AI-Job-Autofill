import { STORAGE_KEYS } from '../shared/constants';
import { ApplicationHistoryEntry } from '../shared/types';
import { getStorageValue, setStorageValue } from './storage-adapter';

const MAX_HISTORY_ENTRIES = 200;

export async function getApplicationHistory(): Promise<ApplicationHistoryEntry[]> {
  return getStorageValue<ApplicationHistoryEntry[]>(STORAGE_KEYS.HISTORY, []);
}

export async function addApplicationHistoryEntry(
  entry: Omit<ApplicationHistoryEntry, 'id' | 'date'>,
): Promise<ApplicationHistoryEntry[]> {
  const history = await getApplicationHistory();
  const newEntry: ApplicationHistoryEntry = {
    ...entry,
    id: crypto.randomUUID(),
    date: new Date().toISOString(),
  };
  const next = [newEntry, ...history].slice(0, MAX_HISTORY_ENTRIES);
  await setStorageValue(STORAGE_KEYS.HISTORY, next);
  return next;
}

export async function clearApplicationHistory(): Promise<void> {
  await setStorageValue(STORAGE_KEYS.HISTORY, []);
}
