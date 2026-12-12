import React, { useEffect, useState } from 'react';
import { Key, Save, Trash2, CheckCircle2, AlertCircle, Wifi } from 'lucide-react';
import {
  AI_PROVIDER_LABELS,
  AVAILABLE_MODELS_BY_PROVIDER,
  DEFAULT_AI_SETTINGS,
  DEFAULT_MODEL_BY_PROVIDER,
} from '../shared/constants';
import { AIProvider, AISettings as AISettingsType } from '../shared/types';
import {
  getAISettings,
  getProviderApiKey,
  removeApiKey,
  saveAISettings,
} from '../storage/settings-storage';
import { sendToBackground } from '../utils/extension-client';

interface AISettingsProps {
  onSettingsSaved?: (settings: AISettingsType) => void;
}

const PROVIDER_META: Record<
  AIProvider,
  { keyPlaceholder: string; customModelPlaceholder: string; shortName: string }
> = {
  gemini: {
    keyPlaceholder: 'AIza...',
    customModelPlaceholder: 'e.g. gemini-2.5-flash-lite',
    shortName: 'Gemini',
  },
  openai: {
    keyPlaceholder: 'sk-...',
    customModelPlaceholder: 'e.g. gpt-4.1-nano',
    shortName: 'ChatGPT / OpenAI',
  },
  anthropic: {
    keyPlaceholder: 'sk-ant-...',
    customModelPlaceholder: 'e.g. claude-3-5-haiku-latest',
    shortName: 'Claude',
  },
};

export const AISettings: React.FC<AISettingsProps> = ({ onSettingsSaved }) => {
  const [settings, setSettings] = useState<AISettingsType>(DEFAULT_AI_SETTINGS);
  const [customModel, setCustomModel] = useState('');
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const provider: AIProvider = settings.provider ?? 'gemini';
  const providerModels = AVAILABLE_MODELS_BY_PROVIDER[provider];
  const providerMeta = PROVIDER_META[provider];
  const providerLabel = AI_PROVIDER_LABELS[provider];
  const activeApiKey = getProviderApiKey(settings, provider);

  useEffect(() => {
    getAISettings().then((loaded) => {
      setSettings(loaded);
      const models = AVAILABLE_MODELS_BY_PROVIDER[loaded.provider ?? 'gemini'];
      const isPreset = models.some((m) => m.id === loaded.model);
      if (!isPreset && loaded.model) {
        setCustomModel(loaded.model);
      }
    });
  }, []);

  const handleProviderChange = (nextProvider: AIProvider) => {
    const nextModels = AVAILABLE_MODELS_BY_PROVIDER[nextProvider];
    const currentIsPreset = nextModels.some((m) => m.id === settings.model);
    const nextModel = currentIsPreset ? settings.model : DEFAULT_MODEL_BY_PROVIDER[nextProvider];
    setCustomModel('');
    setStatus(null);
    setSettings({ ...settings, provider: nextProvider, model: nextModel });
  };

  const handleApiKeyChange = (value: string) => {
    if (provider === 'openai') {
      setSettings({ ...settings, openaiApiKey: value });
    } else if (provider === 'anthropic') {
      setSettings({ ...settings, anthropicApiKey: value });
    } else {
      setSettings({ ...settings, geminiApiKey: value });
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const effectiveModel = customModel.trim() || settings.model || DEFAULT_MODEL_BY_PROVIDER[provider];
    const saved = await saveAISettings({
      ...settings,
      model: effectiveModel,
    });
    setSettings(saved);
    onSettingsSaved?.(saved);
    setStatus({ type: 'success', text: 'AI settings saved locally. API keys stay in background worker only.' });
  };

  const handleRemoveKey = async () => {
    const saved = await removeApiKey(provider);
    setSettings(saved);
    onSettingsSaved?.(saved);
    setStatus({ type: 'success', text: `${providerLabel} API key removed.` });
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setStatus(null);
    try {
      const saved = await saveAISettings({
        ...settings,
        model: customModel.trim() || settings.model || DEFAULT_MODEL_BY_PROVIDER[provider],
      });
      setSettings(saved);
      onSettingsSaved?.(saved);
      const res = await sendToBackground<{ ok: boolean; model: string; message: string }>({
        type: 'AI_TEST_CONNECTION',
      });
      setStatus({ type: res.ok ? 'success' : 'error', text: res.message });
    } catch (err) {
      setStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Connection test failed.',
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-4">
      <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Key className="w-4 h-4 text-brand-600" />
            <h2 className="text-sm font-semibold text-slate-800">AI Provider &amp; Model Settings</h2>
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-md bg-brand-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-700"
          >
            <Save className="w-3.5 h-3.5" /> Save Settings
          </button>
        </div>

        {status && (
          <div
            className={`flex items-center gap-2 rounded-md p-2.5 text-xs ${
              status.type === 'success'
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-rose-50 text-rose-700 border border-rose-200'
            }`}
          >
            {status.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{status.text}</span>
          </div>
        )}

        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            AI Provider
          </label>
          <select
            value={provider}
            onChange={(e) => handleProviderChange(e.target.value as AIProvider)}
            className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs bg-white focus:border-brand-500 focus:outline-none"
          >
            {(Object.keys(AI_PROVIDER_LABELS) as AIProvider[]).map((key) => (
              <option key={key} value={key}>
                {AI_PROVIDER_LABELS[key]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            {providerLabel} API Key
          </label>
          <div className="flex gap-2">
            <input
              type="password"
              value={activeApiKey}
              onChange={(e) => handleApiKeyChange(e.target.value)}
              placeholder={providerMeta.keyPlaceholder}
              className="flex-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-brand-500 focus:outline-none"
            />
            {activeApiKey && (
              <button
                type="button"
                onClick={handleRemoveKey}
                className="inline-flex items-center gap-1 rounded-md border border-rose-200 px-2.5 py-1.5 text-xs text-rose-600 hover:bg-rose-50"
                title="Remove API key"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            Stored in chrome.storage.local. Never exposed to webpage or content scripts.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2.5">
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              {providerMeta.shortName} Model
            </label>
            <select
              value={providerModels.some((m) => m.id === settings.model) && !customModel ? settings.model : ''}
              onChange={(e) => {
                setCustomModel('');
                setSettings({ ...settings, model: e.target.value });
              }}
              className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs bg-white focus:border-brand-500 focus:outline-none"
            >
              {providerModels.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
              <option value="">Custom model ID...</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Custom Model Override (optional)
            </label>
            <input
              type="text"
              value={customModel}
              onChange={(e) => setCustomModel(e.target.value)}
              placeholder={providerMeta.customModelPlaceholder}
              className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-brand-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 space-y-2">
          <label className="flex items-start gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.aiConsentGranted}
              onChange={(e) => setSettings({ ...settings, aiConsentGranted: e.target.checked })}
              className="mt-0.5 rounded border-slate-300 text-brand-600"
            />
            <span className="text-xs text-slate-700">
              <strong>AI Data Consent:</strong> Allow sending relevant candidate profile/resume excerpts and job descriptions to {providerLabel} when I request AI field mapping or answer generation.
            </span>
          </label>

          <label className="flex items-start gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.overwriteExistingFields}
              onChange={(e) => setSettings({ ...settings, overwriteExistingFields: e.target.checked })}
              className="mt-0.5 rounded border-slate-300 text-brand-600"
            />
            <span className="text-xs text-slate-700">
              <strong>Overwrite existing values:</strong> By default, fields you already filled manually are preserved.
            </span>
          </label>
        </div>

        <div className="pt-2">
          <button
            type="button"
            onClick={handleTestConnection}
            disabled={testing || !activeApiKey.trim()}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Wifi className="w-3.5 h-3.5" />
            {testing ? 'Testing...' : `Test ${providerMeta.shortName} Connection`}
          </button>
        </div>
      </div>
    </form>
  );
};
