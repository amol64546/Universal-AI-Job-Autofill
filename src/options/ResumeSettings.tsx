import React, { useEffect, useState } from 'react';
import { FileText, Upload, Trash2, CheckCircle, Sparkles, UserPlus } from 'lucide-react';
import { CandidateProfile, ResumeRecord } from '../shared/types';
import {
  deleteResume,
  getActiveResumeId,
  getResumes,
  saveResume,
  setActiveResumeId,
} from '../storage/resume-storage';
import { mergeProfileFromResume } from '../storage/profile-storage';
import { extractProfileHeuristics, extractTextFromFile, fileToBase64 } from '../utils/resume-parser';
import { sendToBackground } from '../utils/extension-client';

interface ResumeSettingsProps {
  onResumeChanged?: () => void;
}

export const ResumeSettings: React.FC<ResumeSettingsProps> = ({ onResumeChanged }) => {
  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [category, setCategory] = useState('Software Engineering');
  const [selectedResume, setSelectedResume] = useState<ResumeRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    const [list, active] = await Promise.all([getResumes(), getActiveResumeId()]);
    setResumes(list);
    setActiveId(active ?? list[0]?.id ?? null);
    if (list.length > 0 && !selectedResume) {
      setSelectedResume(list.find((r) => r.id === active) ?? list[0]);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const [{ text, fileType }, encoded] = await Promise.all([
        extractTextFromFile(file),
        fileToBase64(file),
      ]);
      if (!text) {
        throw new Error('Could not extract any readable text from this file.');
      }
      const heuristics = extractProfileHeuristics(text);
      const record: ResumeRecord = {
        id: crypto.randomUUID(),
        name: file.name.replace(/\.[^.]+$/, ''),
        category: category.trim() || 'General',
        fileName: file.name,
        fileType,
        mimeType: encoded.mimeType,
        fileBase64: encoded.base64,
        rawText: text,
        extractedProfile: heuristics,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      const updated = await saveResume(record);
      await setActiveResumeId(record.id);
      setResumes(updated);
      setActiveId(record.id);
      setSelectedResume(record);
      onResumeChanged?.();
      setMessage(`Uploaded "${file.name}" and extracted ${text.length} characters.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse resume file.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleSelectActive = async (id: string) => {
    await setActiveResumeId(id);
    setActiveId(id);
    setSelectedResume(resumes.find((r) => r.id === id) ?? null);
    onResumeChanged?.();
  };

  const handleDelete = async (id: string) => {
    const next = await deleteResume(id);
    setResumes(next);
    const nextActive = await getActiveResumeId();
    setActiveId(nextActive);
    setSelectedResume(next.find((r) => r.id === nextActive) ?? next[0] ?? null);
    onResumeChanged?.();
  };

  const handleAIExtract = async () => {
    if (!selectedResume) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const aiProfile = await sendToBackground<Partial<CandidateProfile>>({
        type: 'AI_PARSE_RESUME',
        payload: { rawText: selectedResume.rawText },
      });
      const updatedRecord: ResumeRecord = {
        ...selectedResume,
        extractedProfile: { ...selectedResume.extractedProfile, ...aiProfile },
        updatedAt: new Date().toISOString(),
      };
      const next = await saveResume(updatedRecord);
      setResumes(next);
      setSelectedResume(updatedRecord);
      setMessage('AI extracted structured profile fields from your resume.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI resume parsing failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleApplyToProfile = async () => {
    if (!selectedResume) return;
    setBusy(true);
    setError(null);
    try {
      await mergeProfileFromResume(selectedResume.extractedProfile, false);
      setMessage('Merged extracted resume fields into your Candidate Profile (existing fields preserved).');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to merge into profile.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEditedText = async () => {
    if (!selectedResume) return;
    const next = await saveResume(selectedResume);
    setResumes(next);
    setMessage('Saved manual edits to resume.');
  };

  return (
    <div className="space-y-4">
      <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-2.5">
        <h2 className="text-sm font-semibold text-slate-800">Resume Manager</h2>
        <p className="text-xs text-slate-500">
          Upload PDF, DOCX or TXT resumes for different job categories. All parsing runs locally in your browser.
        </p>

        <div className="flex flex-wrap items-end gap-2">
          <div className="flex-1 min-w-[140px]">
            <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Job Category</label>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
              placeholder="e.g. Backend, Full-Stack, ML"
            />
          </div>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-brand-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-700">
            <Upload className="w-3.5 h-3.5" />
            {busy ? 'Processing...' : 'Upload PDF / DOCX / TXT'}
            <input
              type="file"
              accept=".pdf,.docx,.txt"
              onChange={handleFileUpload}
              disabled={busy}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {message && (
        <div className="rounded-md bg-emerald-50 border border-emerald-200 p-2.5 text-xs text-emerald-700">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-md bg-rose-50 border border-rose-200 p-2.5 text-xs text-rose-700">
          {error}
        </div>
      )}

      {/* Resume List */}
      <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Saved Resumes ({resumes.length})
        </h3>
        {resumes.length === 0 ? (
          <p className="text-xs text-slate-400">No resumes uploaded yet.</p>
        ) : (
          <div className="space-y-1.5">
            {resumes.map((r) => {
              const isActive = r.id === activeId;
              return (
                <div
                  key={r.id}
                  onClick={() => setSelectedResume(r)}
                  className={`flex items-center justify-between rounded-md border p-2 cursor-pointer transition ${
                    selectedResume?.id === r.id
                      ? 'border-brand-500 bg-brand-50/40'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-4 h-4 text-brand-600 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-800 truncate">{r.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {r.category} • {r.fileType.toUpperCase()}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        handleSelectActive(r.id);
                      }}
                      className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium ${
                        isActive
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      <CheckCircle className="w-3 h-3" />
                      {isActive ? 'Selected' : 'Use'}
                    </button>
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        handleDelete(r.id);
                      }}
                      className="p-1 text-slate-400 hover:text-rose-600"
                      title="Delete resume"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Preview & Correction */}
      {selectedResume && (
        <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Preview & Structured Extraction
            </h3>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleAIExtract}
                disabled={busy}
                className="inline-flex items-center gap-1 rounded-md border border-brand-200 bg-brand-50 px-2.5 py-1 text-[11px] font-medium text-brand-700 hover:bg-brand-100 disabled:opacity-50"
              >
                <Sparkles className="w-3 h-3" /> AI Parse
              </button>
              <button
                type="button"
                onClick={handleApplyToProfile}
                disabled={busy}
                className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <UserPlus className="w-3 h-3" /> Merge to Profile
              </button>
            </div>
          </div>

          <div className="rounded bg-slate-50 p-2 text-[11px] text-slate-700 space-y-1">
            <div>
              <strong>Detected:</strong>{' '}
              {[
                selectedResume.extractedProfile.fullName,
                selectedResume.extractedProfile.email,
                selectedResume.extractedProfile.phone,
              ]
                .filter(Boolean)
                .join(' • ') || 'None yet — click AI Parse or edit text below'}
            </div>
            {selectedResume.extractedProfile.programmingLanguages &&
              selectedResume.extractedProfile.programmingLanguages.length > 0 && (
                <div>
                  <strong>Skills:</strong>{' '}
                  {selectedResume.extractedProfile.programmingLanguages.join(', ')}
                </div>
              )}
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Extracted Resume Text (editable)
            </label>
            <textarea
              rows={6}
              value={selectedResume.rawText}
              onChange={(e) =>
                setSelectedResume({ ...selectedResume, rawText: e.target.value })
              }
              className="w-full rounded-md border border-slate-300 p-2 text-[11px] font-mono focus:border-brand-500 focus:outline-none"
            />
            <div className="mt-1.5 flex justify-end">
              <button
                type="button"
                onClick={handleSaveEditedText}
                className="rounded-md bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-slate-900"
              >
                Save Text Edits
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
