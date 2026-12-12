const memoryFallback = new Map<string, unknown>();

function hasChromeStorage(): boolean {
  return typeof chrome !== 'undefined' && Boolean(chrome.storage?.local);
}

export async function getStorageValue<T>(key: string, defaultValue: T): Promise<T> {
  if (hasChromeStorage()) {
    const result = await chrome.storage.local.get(key);
    if (result[key] === undefined) {
      return defaultValue;
    }
    return result[key] as T;
  }
  return memoryFallback.has(key) ? (memoryFallback.get(key) as T) : defaultValue;
}

export async function setStorageValue<T>(key: string, value: T): Promise<void> {
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [key]: value });
    return;
  }
  memoryFallback.set(key, value);
}

function hasChromeSessionStorage(): boolean {
  return typeof chrome !== 'undefined' && Boolean(chrome.storage?.session);
}

export async function removeStorageValue(key: string): Promise<void> {
  if (hasChromeStorage()) {
    await chrome.storage.local.remove(key);
    return;
  }
  memoryFallback.delete(key);
}

export async function getSessionValue<T>(key: string, defaultValue: T): Promise<T> {
  if (hasChromeSessionStorage()) {
    const result = await chrome.storage.session.get(key);
    if (result[key] === undefined) {
      return defaultValue;
    }
    return result[key] as T;
  }
  return memoryFallback.has(key) ? (memoryFallback.get(key) as T) : defaultValue;
}

export async function setSessionValue<T>(key: string, value: T): Promise<void> {
  if (hasChromeSessionStorage()) {
    await chrome.storage.session.set({ [key]: value });
    return;
  }
  memoryFallback.set(key, value);
}
