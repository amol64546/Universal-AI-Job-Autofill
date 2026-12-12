import { DEFAULT_AI_SETTINGS, STORAGE_KEYS } from '../shared/constants';
import { AIProvider, AISettings } from '../shared/types';
import { getStorageValue, setStorageValue } from './storage-adapter';

export function getProviderApiKey(settings: AISettings, provider: AIProvider = settings.provider): string {
  switch (provider) {
    case 'openai':
      return settings.openaiApiKey;
    case 'anthropic':
      return settings.anthropicApiKey;
    case 'gemini':
    default:
      return settings.geminiApiKey;
  }
}

export function hasConfiguredApiKey(settings: AISettings): boolean {
  return Boolean(getProviderApiKey(settings).trim());
}

export async function getAISettings(): Promise<AISettings> {
  const stored = await getStorageValue<Partial<AISettings>>(STORAGE_KEYS.SETTINGS, {});
  return {
    ...DEFAULT_AI_SETTINGS,
    ...stored,
    provider: stored.provider ?? DEFAULT_AI_SETTINGS.provider,
    geminiApiKey: stored.geminiApiKey ?? '',
    openaiApiKey: stored.openaiApiKey ?? '',
    anthropicApiKey: stored.anthropicApiKey ?? '',
  };
}

export async function saveAISettings(partial: Partial<AISettings>): Promise<AISettings> {
  const current = await getAISettings();
  const next: AISettings = {
    ...current,
    ...partial,
    geminiApiKey: (partial.geminiApiKey ?? current.geminiApiKey).trim(),
    openaiApiKey: (partial.openaiApiKey ?? current.openaiApiKey).trim(),
    anthropicApiKey: (partial.anthropicApiKey ?? current.anthropicApiKey).trim(),
  };
  await setStorageValue(STORAGE_KEYS.SETTINGS, next);
  return next;
}

export async function removeApiKey(provider: AIProvider): Promise<AISettings> {
  if (provider === 'openai') return saveAISettings({ openaiApiKey: '' });
  if (provider === 'anthropic') return saveAISettings({ anthropicApiKey: '' });
  return saveAISettings({ geminiApiKey: '' });
}

export async function removeGeminiApiKey(): Promise<AISettings> {
  return removeApiKey('gemini');
}
