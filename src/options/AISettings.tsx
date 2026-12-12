import React, { useEffect, useState } from 'react';
import { Key, Save, Trash2, CheckCircle2, AlertCircle, Wifi } from 'lucide-react';
import { AVAILABLE_GEMINI_MODELS, DEFAULT_AI_SETTINGS } from '../shared/constants';
import { AISettings as AISettingsType } from '../shared/types';
import { getAISettings, removeGeminiApiKey, saveAISettings } from '../storage/settings-storage';
import { sendToBackground } from '../utils/extension-client';

interface AISettingsProps {
  onSettingsSaved?: (settings: AISettingsType) => void;
}

export const AISettings: React.FC<AISettingsProps> = ({ onSettingsSaved }) => {
  const [settings, setSettings] = useState<AISettingsType>(DEFAULT_AI_SETTINGS);
  const [customModel, setCustomModel] = useState('');
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    getAISettings().then((loaded) => {
      setSettings(loaded);
      const isPreset = AVAILABLE_GEMINI_MODELS.some((m) => m.id === loaded.model);
      if (!isPreset && loaded.model) {
        setCustomModel(loaded.model);
      }
    });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const effectiveModel = customModel.trim() || settings.model;
    const saved = await saveAISettings({
      ...settings,
      model: effectiveModel,
    });
    setSettings(saved);
    onSettingsSaved?.(saved);
    setStatus({ type: 'success', text: 'AI settings saved locally. API key stays in background worker only.' });
  };

  const handleRemoveKey = async () => {
    const saved = await removeGeminiApiKey();
    setSettings(saved);
    onSettingsSaved?.(saved);
    setStatus({ type: 'success', text: 'Gemini API key removed.' });
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setStatus(null);
    try {
      await saveAISettings({
        ...settings,
        model: customModel.trim() || settings.model,
      });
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
            <h2 className="text-sm font-semibold text-slate-800">Google Gemini AI Settings</h2>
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
            Gemini API Key
          </label>
          <div className="flex gap-2">
            <input
              type="password"
              value={settings.geminiApiKey}
              onChange={(e) => setSettings({ ...settings, geminiApiKey: e.target.value })}
              placeholder="AIza..."
              className="flex-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-brand-500 focus:outline-none"
            />
            {settings.geminiApiKey && (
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
              Gemini Model
            </label>
            <select
              value={AVAILABLE_GEMINI_MODELS.some((m) => m.id === settings.model) ? settings.model : ''}
              onChange={(e) => {
                setCustomModel('');
                setSettings({ ...settings, model: e.target.value });
              }}
              className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs bg-white focus:border-brand-500 focus:outline-none"
            >
              {AVAILABLE_GEMINI_MODELS.map((m) => (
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
              placeholder="e.g. gemini-2.5-flash-lite"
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
              <strong>AI Data Consent:</strong> Allow sending relevant candidate profile/resume excerpts and job descriptions to Google Gemini when I request AI field mapping or answer generation.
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
            disabled={testing || !settings.geminiApiKey}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Wifi className="w-3.5 h-3.5" />
            {testing ? 'Testing...' : 'Test Gemini Connection'}
          </button>
        </div>
      </div>
    </form>
  );
};
