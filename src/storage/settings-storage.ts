import { DEFAULT_AI_SETTINGS, STORAGE_KEYS } from '../shared/constants';
import { AISettings } from '../shared/types';
import { getStorageValue, setStorageValue } from './storage-adapter';

export async function getAISettings(): Promise<AISettings> {
  const stored = await getStorageValue<Partial<AISettings>>(STORAGE_KEYS.SETTINGS, {});
  return {
    ...DEFAULT_AI_SETTINGS,
    ...stored,
  };
}

export async function saveAISettings(partial: Partial<AISettings>): Promise<AISettings> {
  const current = await getAISettings();
  const next: AISettings = {
    ...current,
    ...partial,
    geminiApiKey: (partial.geminiApiKey ?? current.geminiApiKey).trim(),
  };
  await setStorageValue(STORAGE_KEYS.SETTINGS, next);
  return next;
}

export async function removeGeminiApiKey(): Promise<AISettings> {
  return saveAISettings({ geminiApiKey: '' });
}
