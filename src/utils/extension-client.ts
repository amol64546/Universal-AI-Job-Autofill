import { ExtensionMessage } from '../shared/types';

export interface ExtensionResponse<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

export async function sendToBackground<T>(message: ExtensionMessage): Promise<T> {
  const response = (await chrome.runtime.sendMessage(message)) as ExtensionResponse<T> | undefined;
  if (!response) {
    throw new Error('No response from extension background service worker.');
  }
  if (!response.ok) {
    throw new Error(response.error || 'Background request failed.');
  }
  return response.data as T;
}

export async function getActiveTab(): Promise<chrome.tabs.Tab | null> {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs[0] ?? null;
}

export async function sendToActiveTab<T>(message: ExtensionMessage): Promise<T> {
  const tab = await getActiveTab();
  if (!tab?.id) {
    throw new Error('No active browser tab found.');
  }

  try {
    const response = (await chrome.tabs.sendMessage(tab.id, message)) as ExtensionResponse<T> | undefined;
    if (response) {
      if (!response.ok) throw new Error(response.error || 'Content script error.');
      return response.data as T;
    }
  } catch {
    // Content script might not be injected yet (e.g., tab opened before extension install)
    if (tab.url && (tab.url.startsWith('http://') || tab.url.startsWith('https://'))) {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id, allFrames: true },
        files: ['content.js'],
      });
      const retry = (await chrome.tabs.sendMessage(tab.id, message)) as ExtensionResponse<T> | undefined;
      if (retry?.ok) return retry.data as T;
      throw new Error(retry?.error || 'Failed to communicate with page after injection.');
    }
    throw new Error('Cannot run on this browser page (restricted URL).');
  }

  throw new Error('No response from page content script.');
}
