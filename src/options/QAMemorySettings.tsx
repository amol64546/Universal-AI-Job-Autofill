import React, { useEffect, useState } from 'react';
import { Trash2, Search, BookMarked } from 'lucide-react';
import { LearnedQAEntry } from '../shared/types';
import {
  clearLearnedQAs,
  deleteLearnedQA,
  getLearnedQAs,
  updateLearnedQA,
} from '../storage/qa-memory-storage';

interface QAMemorySettingsProps {
  onChanged?: (entries: LearnedQAEntry[]) => void;
}

export const QAMemorySettings: React.FC<QAMemorySettingsProps> = ({ onChanged }) => {
  const [entries, setEntries] = useState<LearnedQAEntry[]>([]);
  const [query, setQuery] = useState('');

  useEffect(() => {
    getLearnedQAs().then(setEntries);
  }, []);

  const handleUpdateAnswer = async (id: string, answer: string) => {
    const next = await updateLearnedQA(id, { answer });
    setEntries(next);
    onChanged?.(next);
  };

  const handleDelete = async (id: string) => {
    const next = await deleteLearnedQA(id);
    setEntries(next);
    onChanged?.(next);
  };

  const handleClear = async () => {
    await clearLearnedQAs();
    setEntries([]);
    onChanged?.([]);
  };

  const filtered = entries.filter(
    (e) =>
      e.question.toLowerCase().includes(query.toLowerCase()) ||
      e.answer.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between bg-white p-3 rounded-lg border border-slate-200">
        <div className="flex items-center gap-2">
          <BookMarked className="w-4 h-4 text-brand-600" />
          <div>
            <h2 className="text-sm font-semibold text-slate-800">
              Saved Q&amp;A Memory ({entries.length})
            </h2>
            <p className="text-[11px] text-slate-500">
              Answers you filled are saved locally and reused on matching future questions.
            </p>
          </div>
        </div>
        {entries.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1 rounded-md border border-rose-200 px-2.5 py-1 text-xs text-rose-600 hover:bg-rose-50"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear All
          </button>
        )}
      </div>

      {entries.length > 0 && (
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search saved questions or answers..."
            className="w-full rounded-md border border-slate-300 bg-white pl-8 pr-3 py-1.5 text-xs focus:border-brand-500 focus:outline-none"
          />
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-lg bg-white border border-slate-200 p-6 text-center text-xs text-slate-500">
          {entries.length === 0
            ? 'No learned Q&As yet. Fill custom questions in the Review tab with learning enabled to save them here.'
            : 'No saved Q&As match your search.'}
        </div>
      ) : (
        <div className="space-y-2 max-h-[380px] overflow-y-auto">
          {filtered.map((entry) => (
            <div key={entry.id} className="rounded-lg bg-white border border-slate-200 p-2.5 space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-semibold text-slate-800">{entry.question}</p>
                <button
                  type="button"
                  onClick={() => handleDelete(entry.id)}
                  className="text-slate-400 hover:text-rose-600 shrink-0"
                  title="Delete saved Q&A"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <textarea
                rows={2}
                value={entry.answer}
                onChange={(e) => handleUpdateAnswer(entry.id, e.target.value)}
                className="w-full rounded border border-slate-300 p-1.5 text-xs focus:border-brand-500 focus:outline-none"
              />
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span>Used {entry.usageCount} time(s)</span>
                <span>Updated {new Date(entry.updatedAt).toLocaleDateString()}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
