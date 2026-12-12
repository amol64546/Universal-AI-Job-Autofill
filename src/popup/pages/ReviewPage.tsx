import React from 'react';
import {
  Check,
  CheckCheck,
  Eye,
  SkipForward,
  Sparkles,
  Wand2,
  AlertCircle,
} from 'lucide-react';
import { FieldMapping, NormalizedField } from '../../shared/types';
import { formatConfidencePercent, getConfidenceLevel } from '../../utils/confidence';

interface ReviewPageProps {
  fields: NormalizedField[];
  mappings: FieldMapping[];
  busyAction: string | null;
  learnFromFill: boolean;
  onToggleLearnFromFill: (val: boolean) => void;
  onUpdateMapping: (fieldId: string, patch: Partial<FieldMapping>) => void;
  onAcceptAllHighConfidence: () => void;
  onAIMapUncertain: () => void;
  onAIAnswerCustomQuestions: () => void;
  onFillAccepted: () => void;
  onHighlightField: (fieldId: string) => void;
}

export const ReviewPage: React.FC<ReviewPageProps> = ({
  fields,
  mappings,
  busyAction,
  learnFromFill,
  onToggleLearnFromFill,
  onUpdateMapping,
  onAcceptAllHighConfidence,
  onAIMapUncertain,
  onAIAnswerCustomQuestions,
  onFillAccepted,
  onHighlightField,
}) => {
  const fieldById = new Map(fields.map((f) => [f.fieldId, f]));
  const acceptedCount = mappings.filter((m) => m.accepted && !m.skipped && m.suggestedValue.trim()).length;
  const customCount = fields.filter((f) => f.isCustomQuestion).length;
  const uncertainCount = mappings.filter((m) => m.profileKey === 'UNKNOWN' && !m.skipped).length;

  if (fields.length === 0) {
    return (
      <div className="rounded-lg bg-white border border-slate-200 p-6 text-center text-xs text-slate-500">
        No form fields scanned yet. Go to Dashboard and click <strong>Scan Application</strong>.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="bg-white rounded-lg border border-slate-200 p-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <button
            type="button"
            onClick={onAcceptAllHighConfidence}
            className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-200"
          >
            <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
            Accept High-Confidence
          </button>

          <button
            type="button"
            onClick={onAIMapUncertain}
            disabled={Boolean(busyAction) || uncertainCount === 0}
            className="inline-flex items-center gap-1 rounded bg-brand-50 border border-brand-200 px-2 py-1 text-[11px] font-medium text-brand-700 hover:bg-brand-100 disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {busyAction === 'ai-map' ? 'Mapping...' : `AI Map (${uncertainCount})`}
          </button>

          <button
            type="button"
            onClick={onAIAnswerCustomQuestions}
            disabled={Boolean(busyAction) || customCount === 0}
            className="inline-flex items-center gap-1 rounded bg-indigo-50 border border-indigo-200 px-2 py-1 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {busyAction === 'ai-answers' ? 'Drafting...' : `AI Answers (${customCount})`}
          </button>
        </div>

        <button
          type="button"
          onClick={onFillAccepted}
          disabled={Boolean(busyAction) || acceptedCount === 0}
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-md bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          <Wand2 className="w-3.5 h-3.5" />
          {busyAction === 'fill' ? 'Filling Form...' : `Fill ${acceptedCount} Accepted Fields`}
        </button>

        <label className="flex items-center gap-2 text-[11px] text-slate-600 cursor-pointer pt-0.5">
          <input
            type="checkbox"
            checked={learnFromFill}
            onChange={(e) => onToggleLearnFromFill(e.target.checked)}
            className="rounded border-slate-300 text-brand-600"
          />
          <span>Save filled custom answers locally for future applications</span>
        </label>
      </div>

      {/* Field Review Cards */}
      <div className="space-y-2 max-h-[360px] overflow-y-auto pr-0.5">
        {mappings.map((mapping) => {
          const field = fieldById.get(mapping.fieldId);
          if (!field) return null;
          const level = getConfidenceLevel(mapping.confidence);
          const badgeClass =
            level === 'high'
              ? 'bg-emerald-100 text-emerald-700'
              : level === 'medium'
                ? 'bg-amber-100 text-amber-700'
                : 'bg-slate-100 text-slate-600';

          return (
            <div
              key={mapping.fieldId}
              className={`rounded-lg border p-2.5 space-y-1.5 transition ${
                mapping.skipped
                  ? 'bg-slate-50 border-slate-200 opacity-60'
                  : mapping.accepted
                    ? 'bg-white border-emerald-300'
                    : 'bg-white border-slate-200'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-slate-800 truncate">
                      {field.label || field.name || field.placeholder || field.fieldId}
                    </span>
                    {field.required && <span className="text-rose-500 text-xs">*</span>}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                    <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${badgeClass}`}>
                      {formatConfidencePercent(mapping.confidence)}
                    </span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                      {mapping.source === 'ai'
                        ? 'AI Generated'
                        : mapping.source === 'learned'
                          ? 'Saved Q&A'
                          : `Profile: ${mapping.profileKey}`}
                    </span>
                    <span className="text-[10px] text-slate-400">{field.type}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onHighlightField(field.fieldId)}
                    className="p-1 text-slate-400 hover:text-brand-600"
                    title="Highlight on page"
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateMapping(mapping.fieldId, {
                        accepted: !mapping.accepted,
                        skipped: false,
                      })
                    }
                    className={`p-1 rounded ${
                      mapping.accepted && !mapping.skipped
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'text-slate-400 hover:text-emerald-600'
                    }`}
                    title="Accept"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateMapping(mapping.fieldId, {
                        skipped: !mapping.skipped,
                        accepted: false,
                      })
                    }
                    className={`p-1 rounded ${
                      mapping.skipped
                        ? 'bg-slate-200 text-slate-700'
                        : 'text-slate-400 hover:text-slate-700'
                    }`}
                    title="Skip field"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {field.type === 'textarea' || field.isCustomQuestion ? (
                <textarea
                  rows={3}
                  value={mapping.suggestedValue}
                  onChange={(e) =>
                    onUpdateMapping(mapping.fieldId, {
                      suggestedValue: e.target.value,
                      accepted: Boolean(e.target.value.trim()),
                      skipped: false,
                    })
                  }
                  placeholder="Enter or generate answer..."
                  className="w-full rounded border border-slate-300 p-1.5 text-xs focus:border-brand-500 focus:outline-none"
                />
              ) : (field.type === 'select' || field.type === 'radio') && field.options.length > 0 ? (
                <select
                  value={mapping.suggestedValue}
                  onChange={(e) =>
                    onUpdateMapping(mapping.fieldId, {
                      suggestedValue: e.target.value,
                      accepted: Boolean(e.target.value.trim()),
                      skipped: false,
                      userEdited: true,
                    })
                  }
                  className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs focus:border-brand-500 focus:outline-none"
                >
                  <option value="">Select an option...</option>
                  {field.options.map((opt, idx) => {
                    const optVal =
                      opt.value && opt.value !== 'on' ? opt.value : opt.label || opt.value;
                    return (
                      <option key={`${optVal}-${idx}`} value={optVal}>
                        {opt.label || opt.value}
                      </option>
                    );
                  })}
                </select>
              ) : field.type === 'checkbox' ? (
                <select
                  value={mapping.suggestedValue}
                  onChange={(e) =>
                    onUpdateMapping(mapping.fieldId, {
                      suggestedValue: e.target.value,
                      accepted: Boolean(e.target.value.trim()),
                      skipped: false,
                      userEdited: true,
                    })
                  }
                  className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs focus:border-brand-500 focus:outline-none"
                >
                  <option value="">Leave unchanged</option>
                  <option value="true">Checked (Yes)</option>
                  <option value="false">Unchecked (No)</option>
                </select>
              ) : (
                <input
                  type={field.type === 'date' ? 'date' : 'text'}
                  value={mapping.suggestedValue}
                  onChange={(e) =>
                    onUpdateMapping(mapping.fieldId, {
                      suggestedValue: e.target.value,
                      accepted: Boolean(e.target.value.trim()),
                      skipped: false,
                      userEdited: true,
                    })
                  }
                  placeholder={field.currentValue ? `Current: ${field.currentValue}` : 'Suggested value...'}
                  className="w-full rounded border border-slate-300 px-2 py-1 text-xs focus:border-brand-500 focus:outline-none"
                />
              )}

              {mapping.requiresUserInput && !mapping.suggestedValue && (
                <p className="flex items-center gap-1 text-[10px] text-amber-600">
                  <AlertCircle className="w-3 h-3" /> {mapping.reason}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
