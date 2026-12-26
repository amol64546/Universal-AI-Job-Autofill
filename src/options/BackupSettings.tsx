import React, { useState } from 'react';
import { Download, Upload, ShieldAlert, CheckCircle2, AlertCircle } from 'lucide-react';
import { exportAllData, restoreAllData } from '../storage/backup-storage';

interface BackupSettingsProps {
  onRestored?: () => void;
}

export const BackupSettings: React.FC<BackupSettingsProps> = ({ onRestored }) => {
  const [includeApiKey, setIncludeApiKey] = useState(false);
  const [restoreMode, setRestoreMode] = useState<'replace' | 'merge'>('replace');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleExport = async () => {
    setBusy(true);
    setStatus(null);
    try {
      const bundle = await exportAllData(includeApiKey);
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const dateStr = new Date().toISOString().slice(0, 10);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ujaf-backup-${dateStr}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      setStatus({
        type: 'success',
        text: `Exported profile, ${bundle.resumes.length} resume(s), settings, and ${bundle.history.length} history item(s).`,
      });
    } catch (err) {
      setStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to export backup.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setStatus(null);
    try {
      const rawText = await file.text();
      const summary = await restoreAllData(rawText, restoreMode);
      onRestored?.();
      setStatus({
        type: 'success',
        text: `Restored profile, ${summary.resumesCount} resume(s), and ${summary.historyCount} history item(s) (${restoreMode} mode).`,
      });
    } catch (err) {
      setStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to restore backup.',
      });
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-4">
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

      {/* Backup / Export */}
      <section className="bg-white p-3 rounded-lg border border-slate-200 space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-800">Backup Data</h2>
          <p className="text-xs text-slate-500">
            Export your Candidate Profile, Resumes, AI Settings, and Application History to a JSON file.
          </p>
        </div>

        <label className="flex items-start gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={includeApiKey}
            onChange={(e) => setIncludeApiKey(e.target.checked)}
            className="mt-0.5 rounded border-slate-300 text-brand-600"
          />
          <span className="text-xs text-slate-700">
            Include all provider API keys in backup file (leave unchecked if sharing or storing in cloud sync)
          </span>
        </label>

        {includeApiKey && (
          <div className="flex items-start gap-2 rounded-md bg-amber-50 border border-amber-200 p-2 text-[11px] text-amber-800">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>All saved API keys will be stored in plaintext inside the downloaded JSON file.</span>
          </div>
        )}

        <button
          type="button"
          onClick={handleExport}
          disabled={busy}
          className="inline-flex items-center gap-1.5 rounded-md bg-brand-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-700 disabled:opacity-50"
        >
          <Download className="w-3.5 h-3.5" />
          {busy ? 'Exporting...' : 'Download Full Backup (.json)'}
        </button>
      </section>

      {/* Restore / Import */}
      <section className="bg-white p-3 rounded-lg border border-slate-200 space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-800">Restore Data</h2>
          <p className="text-xs text-slate-500">
            Restore from a previously exported `.json` backup file.
          </p>
        </div>

        <div className="space-y-1.5">
          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="radio"
              name="restore-mode"
              value="replace"
              checked={restoreMode === 'replace'}
              onChange={() => setRestoreMode('replace')}
            />
            <span>
              <strong>Replace</strong> existing profile, resumes, and history with backup
            </span>
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="radio"
              name="restore-mode"
              value="merge"
              checked={restoreMode === 'merge'}
              onChange={() => setRestoreMode('merge')}
            />
            <span>
              <strong>Merge</strong> backup into existing data (fills empty profile fields, adds new resumes/history)
            </span>
          </label>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
          <Upload className="w-3.5 h-3.5" />
          {busy ? 'Restoring...' : 'Select Backup File (.json)'}
          <input
            type="file"
            accept=".json,application/json"
            onChange={handleImport}
            disabled={busy}
            className="hidden"
          />
        </label>
      </section>
    </div>
  );
};
