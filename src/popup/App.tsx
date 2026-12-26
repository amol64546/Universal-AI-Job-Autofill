import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  User,
  FileText,
  Sparkles,
  ListChecks,
  History,
  BookMarked,
  DatabaseBackup,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import {
  AISettings as AISettingsType,
  ApplicationHistoryEntry,
  CandidateProfile,
  FieldMapping,
  FillInstruction,
  FillReport,
  JobDescription,
  LearnedQAEntry,
  ResumeRecord,
  ScanResult,
} from '../shared/types';
import { AI_PROVIDER_LABELS, DEFAULT_AI_SETTINGS, EMPTY_PROFILE, PROFILE_KEY_LABELS } from '../shared/constants';
import { getCandidateProfile } from '../storage/profile-storage';
import { getActiveResume } from '../storage/resume-storage';
import { getAISettings } from '../storage/settings-storage';
import {
  addApplicationHistoryEntry,
  clearApplicationHistory,
  getApplicationHistory,
} from '../storage/history-storage';
import { getLearnedQAs, saveMultipleLearnedQAs } from '../storage/qa-memory-storage';
import { getPopupSession, savePopupSession } from '../storage/popup-session-storage';
import { getProfileValueByKey, mapAllFieldsDeterministically } from '../content/field-mapper';
import { getActiveTab, sendToActiveTab, sendToBackground } from '../utils/extension-client';
import { DashboardPage } from './pages/DashboardPage';
import { ReviewPage } from './pages/ReviewPage';
import { HistoryPage } from './pages/HistoryPage';
import { ProfileSettings } from '../options/ProfileSettings';
import { ResumeSettings } from '../options/ResumeSettings';
import { AISettings } from '../options/AISettings';
import { BackupSettings } from '../options/BackupSettings';
import { QAMemorySettings } from '../options/QAMemorySettings';

type PopupTab = 'dashboard' | 'review' | 'profile' | 'resumes' | 'settings' | 'qa' | 'history' | 'backup';

export const App: React.FC = () => {
  const [tab, setTab] = useState<PopupTab>('dashboard');
  const [profile, setProfile] = useState<CandidateProfile>(EMPTY_PROFILE);
  const [settings, setSettings] = useState<AISettingsType>(DEFAULT_AI_SETTINGS);
  const [activeResume, setActiveResume] = useState<ResumeRecord | null>(null);
  const [history, setHistory] = useState<ApplicationHistoryEntry[]>([]);
  const [learnedQAs, setLearnedQAs] = useState<LearnedQAEntry[]>([]);
  const [pageLearning, setPageLearning] = useState(false);
  const [learnFromFill, setLearnFromFill] = useState(false);
  const [activeTabId, setActiveTabId] = useState<number | null>(null);
  const [activeTabUrl, setActiveTabUrl] = useState<string>('');
  const [hydrated, setHydrated] = useState(false);

  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [mappings, setMappings] = useState<FieldMapping[]>([]);
  const [jobDescription, setJobDescription] = useState<JobDescription | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadInitialState = async () => {
    const [p, s, r, h, q, activeTab] = await Promise.all([
      getCandidateProfile(),
      getAISettings(),
      getActiveResume(),
      getApplicationHistory(),
      getLearnedQAs(),
      getActiveTab().catch(() => null),
    ]);
    setProfile(p);
    setSettings(s);
    setActiveResume(r);
    setHistory(h);
    setLearnedQAs(q);

    if (activeTab?.id && activeTab.url) {
      setActiveTabId(activeTab.id);
      setActiveTabUrl(activeTab.url);
      const cached = await getPopupSession(activeTab.id);
      if (cached && cached.url === activeTab.url && cached.scanResult) {
        setScanResult(cached.scanResult);
        const status = await chrome.tabs.sendMessage(activeTab.id, {
          type: 'PAGE_LEARNING', url: activeTab.url,
        }).catch(() => null);
        setPageLearning(status?.data === true);
        setMappings(cached.mappings);
        setJobDescription(cached.jobDescription);
        setTab((cached.activeTab as PopupTab) || 'dashboard');
      }
    }
    setHydrated(true);
  };

  useEffect(() => {
    loadInitialState();
  }, []);

  useEffect(() => {
    if (!hydrated || activeTabId === null || !activeTabUrl) return;
    savePopupSession(activeTabId, {
      url: activeTabUrl,
      activeTab: tab,
      scanResult,
      mappings,
      jobDescription,
      updatedAt: new Date().toISOString(),
    }).catch(() => {
      // Ignore session storage errors
    });
  }, [hydrated, activeTabId, activeTabUrl, tab, scanResult, mappings, jobDescription]);

  const handleScan = async () => {
    setBusyAction('scan');
    setBanner(null);
    try {
      const result = await sendToActiveTab<ScanResult>({ type: 'SCAN_FORM' });
      setPageLearning(false);
      setLearnFromFill(false);
      setScanResult(result);
      const initialMappings = mapAllFieldsDeterministically(
        result.fields,
        profile,
        settings.autoFillHighConfidenceThreshold,
        learnedQAs,
        activeResume,
      );
      setMappings(initialMappings);
      setBanner({
        type: 'success',
        text: `Detected ${result.fields.length} fields on ${result.atsPlatform.toUpperCase()}.`,
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to scan page.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleAnalyzeJD = async () => {
    if (!scanResult?.jobDescriptionText) {
      setBanner({ type: 'error', text: 'No job description text found on this page.' });
      return;
    }
    setBusyAction('jd');
    setBanner(null);
    try {
      const jd = await sendToBackground<JobDescription>({
        type: 'AI_ANALYZE_JD',
        payload: { rawText: scanResult.jobDescriptionText, url: scanResult.url },
      });
      setJobDescription(jd);
      setBanner({ type: 'success', text: 'Job description analyzed successfully.' });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to analyze job description.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const executeFill = async (selectedMappings: FieldMapping[]) => {
    if (!scanResult) return;
    const instructions: FillInstruction[] = selectedMappings
      .filter((m) => m.accepted && !m.skipped && m.suggestedValue.trim().length > 0)
      .map((m) => ({
        fieldId: m.fieldId,
        value: m.suggestedValue,
        overwriteExisting: settings.overwriteExistingFields || Boolean(m.userEdited),
        ...(m.profileKey === 'RESUME_FILE' && activeResume?.fileBase64
          ? {
              fileData: {
                fileName: activeResume.fileName,
                mimeType: activeResume.mimeType || 'application/pdf',
                base64: activeResume.fileBase64,
              },
            }
          : {}),
      }));

    if (instructions.length === 0) {
      setTab('review');
      setBanner({
        type: 'error',
        text: 'No high-confidence profile matches ready to fill. Use "AI Map" or "AI Answers" in Review for custom questions.',
      });
      return;
    }

    setBusyAction('fill');
    setBanner(null);
    try {
      const report = await sendToActiveTab<FillReport>({
        type: 'FILL_FIELDS',
        payload: { instructions },
      });

      const updatedHistory = await addApplicationHistoryEntry({
        companyName: jobDescription?.company || scanResult.companyGuess,
        jobTitle: jobDescription?.title || scanResult.jobTitleGuess,
        website: scanResult.hostname,
        atsPlatform: scanResult.atsPlatform,
        fieldsDetected: scanResult.fields.length,
        fieldsFilled: report.filledCount,
        fieldsSkipped: report.skippedCount,
      });
      setHistory(updatedHistory);

      if (learnFromFill) {
        const fieldById = new Map(scanResult.fields.map((f) => [f.fieldId, f]));
        const qaItems = selectedMappings
          .filter(
            (m) =>
              report.results.some(r => r.fieldId === m.fieldId && r.success && !r.skipped) &&
              m.accepted &&
              !m.skipped &&
              m.suggestedValue.trim() &&
              m.profileKey !== 'RESUME_FILE' &&
              (m.profileKey === 'CUSTOM_QUESTION' ||
                m.profileKey === 'UNKNOWN' ||
                m.profileKey === 'LEARNED_QA' ||
                m.source === 'ai' ||
                m.userEdited),
          )
          .map((m) => {
            const f = fieldById.get(m.fieldId);
            return {
              question: f?.label || f?.section || f?.placeholder || f?.name || '',
              answer: m.suggestedValue,
            };
          })
          .filter((item) => item.question.trim().length > 0);

        if (qaItems.length > 0) {
          const updatedQAs = await saveMultipleLearnedQAs(qaItems);
          setLearnedQAs(updatedQAs);
        }
      }

      setBanner({
        type: 'success',
        text: `Filled ${report.filledCount} fields (${report.skippedCount} skipped, ${report.failedCount} failed). Review before submitting!`,
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to fill fields.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleAutofillHighConfidence = async () => {
    const highConfidence = mappings.map((m) =>
      !m.skipped && !m.requiresUserConfirmation && m.confidence >= settings.autoFillHighConfidenceThreshold && m.suggestedValue.trim()
        ? { ...m, accepted: true, skipped: false }
        : m,
    );
    setMappings(highConfidence);
    await executeFill(highConfidence);
  };

  const handleClearFilled = async () => {
    setBusyAction('clear');
    try {
      const res = await sendToActiveTab<{ clearedCount: number }>({ type: 'CLEAR_FILLED_FIELDS' });
      setBanner({ type: 'success', text: `Cleared ${res.clearedCount} extension-filled fields.` });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to clear fields.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleUpdateMapping = (fieldId: string, patch: Partial<FieldMapping>) => {
    setMappings((prev) =>
      prev.map((m) => (m.fieldId === fieldId ? { ...m, ...patch } : m)),
    );
  };

  const handleAcceptAllHighConfidence = () => {
    setMappings((prev) =>
      prev.map((m) =>
        !m.skipped && !m.requiresUserConfirmation && m.confidence >= settings.autoFillHighConfidenceThreshold && m.suggestedValue.trim()
          ? { ...m, accepted: true, skipped: false }
          : m,
      ),
    );
  };

  const handleAIMapUncertain = async () => {
    if (!scanResult) return;
    const uncertainIds = new Set(
      mappings.filter((m) => m.profileKey === 'UNKNOWN' && !m.skipped).map((m) => m.fieldId),
    );
    const uncertainFields = scanResult.fields.filter((f) => uncertainIds.has(f.fieldId));
    if (uncertainFields.length === 0) return;

    setBusyAction('ai-map');
    setBanner(null);
    try {
      const aiResults = await sendToBackground<
        Array<{
          fieldId: string;
          profileKey: string;
          confidence: number;
          reason: string;
          requiresUserConfirmation: boolean;
        }>
      >({
        type: 'AI_MAP_FIELDS',
        payload: {
          fields: uncertainFields,
          profileKeys: Object.keys(PROFILE_KEY_LABELS),
          jobDescription,
        },
      });

      const byId = new Map(aiResults.map((r) => [r.fieldId, r]));
      setMappings((prev) =>
        prev.map((m) => {
          const ai = byId.get(m.fieldId);
          if (!ai) return m;
          const val = ai.profileKey !== 'UNKNOWN' ? getProfileValueByKey(profile, ai.profileKey) : '';
          return {
            ...m,
            profileKey: ai.profileKey,
            suggestedValue: val,
            confidence: ai.confidence,
            source: 'ai',
            reason: ai.reason,
            requiresUserConfirmation: ai.requiresUserConfirmation || !val,
            requiresUserInput: !val,
            accepted: !ai.requiresUserConfirmation && Boolean(val),
          };
        }),
      );
      setBanner({ type: 'success', text: `AI mapped ${aiResults.length} uncertain fields.` });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'AI field mapping failed.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleAIAnswerCustomQuestions = async () => {
    if (!scanResult) return;
    const customFields = scanResult.fields.filter((f) => f.isCustomQuestion);
    if (customFields.length === 0) return;

    setBusyAction('ai-answers');
    setBanner(null);
    try {
      const answers = await sendToBackground<
        Array<{
          fieldId?: string;
          question: string;
          answer: string;
          confidence: number;
          sourceFields: string[];
          requiresUserInput: boolean;
        }>
      >({
        type: 'AI_GENERATE_ANSWERS',
        payload: {
          questions: customFields.map((f) => ({
            fieldId: f.fieldId,
            question: f.label || f.surroundingText || f.placeholder,
            section: f.section,
            maxLengthHint: f.type === 'textarea' ? 'medium' : 'short',
          })),
          profile,
          resumeText: activeResume?.rawText || '',
          jobDescription,
        },
      });

      setMappings((prev) =>
        prev.map((m) => {
          const match = answers.find(
            (a, idx) => a.fieldId === m.fieldId || customFields[idx]?.fieldId === m.fieldId,
          );
          if (!match) return m;
          return {
            ...m,
            profileKey: 'CUSTOM_QUESTION',
            suggestedValue: match.answer,
            confidence: match.confidence,
            source: 'ai',
            sourceFields: match.sourceFields,
            requiresUserInput: match.requiresUserInput,
            requiresUserConfirmation: true,
            accepted: !match.requiresUserInput && Boolean(match.answer.trim()),
          };
        }),
      );
      setBanner({ type: 'success', text: `Generated ${answers.length} custom question answers.` });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'AI answer generation failed.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleHighlightField = async (fieldId: string) => {
    try {
      await sendToActiveTab({ type: 'HIGHLIGHT_FIELD', payload: { fieldId } });
    } catch {
      // ignore if tab unavailable
    }
  };

  const handleClearHistory = async () => {
    await clearApplicationHistory();
    setHistory([]);
  };

  return (
    <div className="w-[440px] min-h-[540px] max-h-[600px] flex flex-col bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-3 py-2.5 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-brand-600 text-white flex items-center justify-center text-xs font-bold">
            AI
          </div>
          <div>
            <h1 className="text-xs font-bold text-slate-900 leading-tight">Universal Job Autofill</h1>
            <p className="text-[10px] text-slate-500 leading-tight">Local-first • {AI_PROVIDER_LABELS[settings.provider]}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => chrome.runtime.openOptionsPage()}
          className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-slate-600 hover:bg-slate-100"
          title="Open full Settings page"
        >
          <ExternalLink className="w-3 h-3" /> Full View
        </button>
      </header>

      {/* Navigation Tabs */}
      <nav className="bg-white border-b border-slate-200 px-2 py-1 flex items-center justify-between gap-0.5 shrink-0">
        <NavTab active={tab === 'dashboard'} onClick={() => setTab('dashboard')} icon={<LayoutDashboard className="w-3.5 h-3.5" />} label="Home" />
        <NavTab active={tab === 'review'} onClick={() => setTab('review')} icon={<ListChecks className="w-3.5 h-3.5" />} label="Review" />
        <NavTab active={tab === 'profile'} onClick={() => setTab('profile')} icon={<User className="w-3.5 h-3.5" />} label="Profile" />
        <NavTab active={tab === 'resumes'} onClick={() => setTab('resumes')} icon={<FileText className="w-3.5 h-3.5" />} label="Resume" />
        <NavTab active={tab === 'settings'} onClick={() => setTab('settings')} icon={<Sparkles className="w-3.5 h-3.5" />} label="AI" />
        <NavTab active={tab === 'qa'} onClick={() => setTab('qa')} icon={<BookMarked className="w-3.5 h-3.5" />} label="Q&As" />
        <NavTab active={tab === 'history'} onClick={() => setTab('history')} icon={<History className="w-3.5 h-3.5" />} label="History" />
        <NavTab active={tab === 'backup'} onClick={() => setTab('backup')} icon={<DatabaseBackup className="w-3.5 h-3.5" />} label="Backup" />
      </nav>

      {/* Banner */}
      {banner && (
        <div
          className={`mx-3 mt-2.5 flex items-start gap-2 rounded-md p-2 text-xs shrink-0 ${
            banner.type === 'success'
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-rose-50 text-rose-700 border border-rose-200'
          }`}
        >
          {banner.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span className="leading-snug">{banner.text}</span>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-3">
        {tab === 'dashboard' && scanResult && (
          <label className="flex gap-2 text-xs mb-3">
            <input type="checkbox" checked={pageLearning} onChange={async (event) => {
              const enabled = event.target.checked;
              const actual = await sendToActiveTab<boolean>({
                type: 'PAGE_LEARNING', enabled, url: scanResult.url,
              }).catch(() => null);
              if (actual !== null) setPageLearning(actual);
              if (actual !== enabled) setBanner({ type: 'error', text: 'Scan this page again to change learning.' });
            }} />
            Save my edits to custom questions on this page until navigation or rescan
          </label>
        )}
        {tab === 'dashboard' && (
          <DashboardPage
            profile={profile}
            settings={settings}
            activeResume={activeResume}
            scanResult={scanResult}
            jobDescription={jobDescription}
            busyAction={busyAction}
            onScan={handleScan}
            onAnalyzeJD={handleAnalyzeJD}
            onAutofillHighConfidence={handleAutofillHighConfidence}
            onOpenReview={() => setTab('review')}
            onClearFilled={handleClearFilled}
          />
        )}
        {tab === 'review' && (
          <ReviewPage
            fields={scanResult?.fields ?? []}
            mappings={mappings}
            busyAction={busyAction}
            learnFromFill={learnFromFill}
            onToggleLearnFromFill={setLearnFromFill}
            onUpdateMapping={handleUpdateMapping}
            onAcceptAllHighConfidence={handleAcceptAllHighConfidence}
            onAIMapUncertain={handleAIMapUncertain}
            onAIAnswerCustomQuestions={handleAIAnswerCustomQuestions}
            onFillAccepted={() => executeFill(mappings)}
            onHighlightField={handleHighlightField}
          />
        )}
        {tab === 'profile' && <ProfileSettings onProfileSaved={setProfile} />}
        {tab === 'resumes' && (
          <ResumeSettings
            onResumeChanged={() => {
              getActiveResume().then(setActiveResume);
              getCandidateProfile().then(setProfile);
            }}
          />
        )}
        {tab === 'settings' && <AISettings onSettingsSaved={setSettings} />}
        {tab === 'qa' && <QAMemorySettings onChanged={setLearnedQAs} />}
        {tab === 'history' && (
          <HistoryPage entries={history} onClearHistory={handleClearHistory} />
        )}
        {tab === 'backup' && <BackupSettings onRestored={loadInitialState} />}
      </main>
    </div>
  );
};

const NavTab: React.FC<{
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}> = ({ active, onClick, icon, label }) => (
  <button
    type="button"
    onClick={onClick}
    className={`flex-1 flex flex-col items-center justify-center gap-0.5 rounded-md py-1.5 text-[10px] font-medium transition ${
      active
        ? 'bg-brand-50 text-brand-700'
        : 'text-slate-500 hover:bg-slate-100 hover:text-slate-700'
    }`}
  >
    {icon}
    <span>{label}</span>
  </button>
);
