import React from 'react';
import { Trash2, Building2, Calendar } from 'lucide-react';
import { ApplicationHistoryEntry } from '../../shared/types';

interface HistoryPageProps {
  entries: ApplicationHistoryEntry[];
  onClearHistory: () => void;
}

export const HistoryPage: React.FC<HistoryPageProps> = ({ entries, onClearHistory }) => {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between bg-white p-3 rounded-lg border border-slate-200">
        <div>
          <h2 className="text-sm font-semibold text-slate-800">Application History</h2>
          <p className="text-[11px] text-slate-500">
            Local log only. Sensitive form answers are not stored.
          </p>
        </div>
        {entries.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            className="inline-flex items-center gap-1 rounded-md border border-rose-200 px-2.5 py-1 text-xs text-rose-600 hover:bg-rose-50"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear
          </button>
        )}
      </div>

      {entries.length === 0 ? (
        <div className="rounded-lg bg-white border border-slate-200 p-6 text-center text-xs text-slate-500">
          No autofill operations recorded yet.
        </div>
      ) : (
        <div className="space-y-2 max-h-[380px] overflow-y-auto">
          {entries.map((entry) => (
            <div key={entry.id} className="rounded-lg bg-white border border-slate-200 p-2.5 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-800 truncate">
                  {entry.jobTitle || 'Job Application'}
                </span>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 uppercase">
                  {entry.atsPlatform}
                </span>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Building2 className="w-3 h-3" /> {entry.companyName || entry.website}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3 h-3" /> {new Date(entry.date).toLocaleDateString()}
                </span>
              </div>
              <div className="flex items-center gap-3 pt-1 text-[11px]">
                <span className="text-slate-600">Detected: {entry.fieldsDetected}</span>
                <span className="text-emerald-600 font-medium">Filled: {entry.fieldsFilled}</span>
                <span className="text-slate-400">Skipped: {entry.fieldsSkipped}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
