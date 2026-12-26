import { AI_PROVIDER_LABELS } from '../../shared/constants';
import React from 'react';
import {
  Search,
  Sparkles,
  Wand2,
  ListChecks,
  Eraser,
  Globe,
  Layers,
  FileCheck,
  Wifi,
  AlertTriangle,
} from 'lucide-react';
import { AISettings, CandidateProfile, JobDescription, ResumeRecord, ScanResult } from '../../shared/types';
import { calculateProfileCompletion } from '../../shared/validators';
import { hasConfiguredApiKey } from '../../storage/settings-storage';

interface DashboardPageProps {
  profile: CandidateProfile;
  settings: AISettings;
  activeResume: ResumeRecord | null;
  scanResult: ScanResult | null;
  jobDescription: JobDescription | null;
  busyAction: string | null;
  onScan: () => void;
  onAnalyzeJD: () => void;
  onAutofillHighConfidence: () => void;
  onOpenReview: () => void;
  onClearFilled: () => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  profile,
  settings,
  activeResume,
  scanResult,
  jobDescription,
  busyAction,
  onScan,
  onAnalyzeJD,
  onAutofillHighConfidence,
  onOpenReview,
  onClearFilled,
}) => {
  const completion = calculateProfileCompletion(profile);
  const hasApiKey = hasConfiguredApiKey(settings);

  return (
    <div className="space-y-3">
      {/* Status Grid */}
      <div className="grid grid-cols-2 gap-2">
        <StatusCard
          icon={<Globe className="w-3.5 h-3.5 text-brand-600" />}
          label="Website"
          value={scanResult?.hostname || 'Not scanned yet'}
        />
        <StatusCard
          icon={<Layers className="w-3.5 h-3.5 text-brand-600" />}
          label="ATS Platform"
          value={scanResult ? scanResult.atsPlatform.toUpperCase() : '—'}
        />
        <StatusCard
          icon={<ListChecks className="w-3.5 h-3.5 text-emerald-600" />}
          label="Detected Fields"
          value={scanResult ? `${scanResult.fields.length} fields` : '—'}
        />
        <StatusCard
          icon={<FileCheck className="w-3.5 h-3.5 text-indigo-600" />}
          label="Profile Complete"
          value={`${completion}%`}
        />
        <StatusCard
          icon={<Wifi className={`w-3.5 h-3.5 ${hasApiKey ? 'text-emerald-600' : 'text-amber-500'}`} />}
          label={AI_PROVIDER_LABELS[settings.provider]}
          value={hasApiKey ? settings.model : 'API Key Missing'}
        />
        <StatusCard
          icon={<FileCheck className="w-3.5 h-3.5 text-slate-600" />}
          label="Selected Resume"
          value={activeResume ? activeResume.name : 'None uploaded'}
        />
      </div>

      {/* Multi-step indicator */}
      {scanResult?.stepInfo.isMultiStep && (
        <div className="rounded-md bg-indigo-50 border border-indigo-200 px-3 py-2 text-xs text-indigo-800 flex items-center justify-between">
          <span>
            <strong>Multi-step form:</strong> Step {scanResult.stepInfo.currentStep}
            {scanResult.stepInfo.totalSteps ? ` of ${scanResult.stepInfo.totalSteps}` : ''}
          </span>
          <span className="text-[11px] text-indigo-600 truncate max-w-[140px]">
            {scanResult.stepInfo.stepLabel}
          </span>
        </div>
      )}

      {/* Warnings */}
      {!hasApiKey && (
        <div className="flex items-start gap-2 rounded-md bg-amber-50 border border-amber-200 p-2.5 text-xs text-amber-800">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Add your {AI_PROVIDER_LABELS[settings.provider]} API key in <strong>AI Settings</strong> to enable AI field mapping, JD analysis, and custom question answering.
          </span>
        </div>
      )}

      {/* Analyzed JD Summary */}
      {jobDescription && (
        <div className="rounded-lg bg-white border border-slate-200 p-2.5 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Analyzed Job
            </span>
            <span className="text-[11px] text-slate-500">{jobDescription.employmentType}</span>
          </div>
          <p className="text-xs font-semibold text-slate-800">
            {jobDescription.title || 'Job Posting'} {jobDescription.company ? `at ${jobDescription.company}` : ''}
          </p>
          {jobDescription.requiredSkills.length > 0 && (
            <p className="text-[11px] text-slate-600 line-clamp-2">
              <strong>Skills:</strong> {jobDescription.requiredSkills.slice(0, 8).join(', ')}
            </p>
          )}
        </div>
      )}

      {/* Primary Actions */}
      <div className="bg-white rounded-lg border border-slate-200 p-3 space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Actions</h3>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onScan}
            disabled={Boolean(busyAction)}
            className="inline-flex items-center justify-center gap-1.5 rounded-md bg-brand-600 px-3 py-2 text-xs font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            <Search className="w-3.5 h-3.5" />
            {busyAction === 'scan' ? 'Scanning...' : 'Scan Application'}
          </button>

          <button
            type="button"
            onClick={onAnalyzeJD}
            disabled={Boolean(busyAction) || !scanResult}
            className="inline-flex items-center justify-center gap-1.5 rounded-md border border-brand-200 bg-brand-50 px-3 py-2 text-xs font-medium text-brand-700 hover:bg-brand-100 disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {busyAction === 'jd' ? 'Analyzing...' : 'Analyze JD'}
          </button>

          <button
            type="button"
            onClick={onAutofillHighConfidence}
            disabled={Boolean(busyAction) || !scanResult || scanResult.fields.length === 0}
            className="inline-flex items-center justify-center gap-1.5 rounded-md bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            <Wand2 className="w-3.5 h-3.5" />
            {busyAction === 'fill' ? 'Filling...' : 'Autofill Form'}
          </button>

          <button
            type="button"
            onClick={onOpenReview}
            disabled={Boolean(busyAction) || !scanResult || scanResult.fields.length === 0}
            className="inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <ListChecks className="w-3.5 h-3.5" />
            Review Answers
          </button>
        </div>

        <button
          type="button"
          onClick={onClearFilled}
          disabled={Boolean(busyAction)}
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-200 px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-50 disabled:opacity-50"
        >
          <Eraser className="w-3.5 h-3.5" />
          Clear Filled Fields
        </button>
      </div>

      <p className="text-[11px] text-center text-slate-400">
        This extension never submits applications automatically. Always review before submitting.
      </p>
    </div>
  );
};

const StatusCard: React.FC<{ icon: React.ReactNode; label: string; value: string }> = ({
  icon,
  label,
  value,
}) => (
  <div className="rounded-lg bg-white border border-slate-200 p-2.5">
    <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mb-0.5">
      {icon}
      <span>{label}</span>
    </div>
    <p className="text-xs font-semibold text-slate-800 truncate" title={value}>
      {value}
    </p>
  </div>
);
