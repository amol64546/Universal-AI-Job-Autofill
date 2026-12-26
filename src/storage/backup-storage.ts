import { z } from 'zod';
import { DEFAULT_AI_SETTINGS, EMPTY_PROFILE, STORAGE_KEYS } from '../shared/constants';
import {
  AISettings,
  ApplicationHistoryEntry,
  CandidateProfile,
  LearnedQAEntry,
  ResumeRecord,
} from '../shared/types';
import { getCandidateProfile, saveCandidateProfile } from './profile-storage';
import {
  getActiveResumeId,
  getResumes,
  setActiveResumeId,
} from './resume-storage';
import { getAISettings, saveAISettings } from './settings-storage';
import { getApplicationHistory } from './history-storage';
import { getLearnedQAs, normalizeQuestion } from './qa-memory-storage';
import { setStorageValue } from './storage-adapter';

const EducationEntrySchema = z.object({
  id: z.string(),
  degree: z.string(),
  university: z.string(),
  graduationYear: z.string(),
  gpa: z.string().optional(),
});

const CandidateProfileSchema = z.object({
  fullName: z.string().default(''),
  firstName: z.string().default(''),
  lastName: z.string().default(''),
  email: z.string().default(''),
  phone: z.string().default(''),
  currentCity: z.string().default(''),
  currentCountry: z.string().default(''),
  linkedinUrl: z.string().default(''),
  githubUrl: z.string().default(''),
  portfolioUrl: z.string().default(''),
  currentJobTitle: z.string().default(''),
  totalExperience: z.string().default(''),
  currentCompany: z.string().default(''),
  previousCompany: z.string().default(''),
  currentCTC: z.string().default(''),
  expectedCTC: z.string().default(''),
  noticePeriod: z.string().default(''),
  availabilityToJoin: z.string().default(''),
  preferredEmploymentType: z.string().default(''),
  preferredWorkLocation: z.string().default(''),
  programmingLanguages: z.array(z.string()).default([]),
  frameworks: z.array(z.string()).default([]),
  databases: z.array(z.string()).default([]),
  cloudTechnologies: z.array(z.string()).default([]),
  toolsAndTechnologies: z.array(z.string()).default([]),
  education: z.array(EducationEntrySchema).default([]),
  workAuthorization: z.string().default(''),
  relocationPreference: z.string().default(''),
  remoteWorkPreference: z.string().default(''),
  summary: z.string().default(''),
  additionalInfo: z.record(z.string()).default({}),
  updatedAt: z.string().default(() => new Date().toISOString()),
});

const ResumeRecordSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: z.string(),
  fileName: z.string(),
  fileType: z.enum(['pdf', 'docx', 'txt']),
  mimeType: z.string().optional(),
  fileBase64: z.string().optional(),
  rawText: z.string(),
  extractedProfile: CandidateProfileSchema.partial().default({}),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const AISettingsSchema = z.object({
  provider: z.enum(['gemini', 'openai', 'anthropic']).default('gemini'),
  geminiApiKey: z.string().default(''),
  openaiApiKey: z.string().default(''),
  anthropicApiKey: z.string().default(''),
  model: z.string().default(DEFAULT_AI_SETTINGS.model),
  aiConsentGranted: z.boolean().default(false),
  overwriteExistingFields: z.boolean().default(false),
  autoFillHighConfidenceThreshold: z.number().min(0).max(1).default(0.85),
});

const HistoryEntrySchema = z.object({
  id: z.string(),
  companyName: z.string(),
  jobTitle: z.string(),
  website: z.string(),
  atsPlatform: z.enum([
    'greenhouse',
    'lever',
    'ashby',
    'workday',
    'smartrecruiters',
    'icims',
    'linkedin',
    'indeed',
    'generic',
  ]),
  date: z.string(),
  fieldsDetected: z.number(),
  fieldsFilled: z.number(),
  fieldsSkipped: z.number(),
});

const LearnedQAEntrySchema = z.object({
  id: z.string(),
  question: z.string(),
  normalizedQuestion: z.string(),
  answer: z.string(),
  usageCount: z.number().default(1),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const BackupBundleSchema = z.object({
  version: z.literal(1),
  exportedAt: z.string(),
  profile: CandidateProfileSchema,
  resumes: z.array(ResumeRecordSchema).default([]),
  activeResumeId: z.string().nullable().default(null),
  settings: AISettingsSchema,
  history: z.array(HistoryEntrySchema).default([]),
  learnedQAs: z.array(LearnedQAEntrySchema).default([]),
});

export type BackupBundle = z.infer<typeof BackupBundleSchema>;

export async function exportAllData(includeApiKey = false): Promise<BackupBundle> {
  const [profile, resumes, activeResumeId, settings, history, learnedQAs] = await Promise.all([
    getCandidateProfile(),
    getResumes(),
    getActiveResumeId(),
    getAISettings(),
    getApplicationHistory(),
    getLearnedQAs(),
  ]);

  const safeSettings: AISettings = {
    ...settings,
    geminiApiKey: includeApiKey ? settings.geminiApiKey : '',
    openaiApiKey: includeApiKey ? settings.openaiApiKey : '',
    anthropicApiKey: includeApiKey ? settings.anthropicApiKey : '',
  };

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    profile: { ...EMPTY_PROFILE, ...profile },
    resumes,
    activeResumeId,
    settings: safeSettings,
    history,
    learnedQAs,
  };
}

export interface RestoreSummary {
  resumesCount: number;
  historyCount: number;
  apiKeyRestored: boolean;
}

export async function restoreAllData(
  rawJson: string,
  mode: 'replace' | 'merge' = 'replace',
): Promise<RestoreSummary> {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawJson);
  } catch {
    throw new Error('Invalid backup file: not valid JSON.');
  }

  const parsed = BackupBundleSchema.safeParse(parsedJson);
  if (!parsed.success) {
    throw new Error('Invalid backup file format or unsupported backup version.');
  }

  const bundle = parsed.data;
  for (const qa of bundle.learnedQAs) qa.normalizedQuestion = normalizeQuestion(qa.question);
  const currentSettings = await getAISettings();
  const nextGeminiKey = bundle.settings.geminiApiKey.trim() || currentSettings.geminiApiKey;
  const nextOpenaiKey = bundle.settings.openaiApiKey.trim() || currentSettings.openaiApiKey;
  const nextAnthropicKey = bundle.settings.anthropicApiKey.trim() || currentSettings.anthropicApiKey;
  const anyRestoredKey = Boolean(
    bundle.settings.geminiApiKey.trim() ||
      bundle.settings.openaiApiKey.trim() ||
      bundle.settings.anthropicApiKey.trim(),
  );

  if (mode === 'replace') {
    await saveCandidateProfile(bundle.profile as CandidateProfile);
    await setStorageValue(STORAGE_KEYS.RESUMES, bundle.resumes as ResumeRecord[]);
    await setActiveResumeId(bundle.activeResumeId);
    await saveAISettings({
      ...bundle.settings,
      geminiApiKey: nextGeminiKey,
      openaiApiKey: nextOpenaiKey,
      anthropicApiKey: nextAnthropicKey,
    });
    await setStorageValue(STORAGE_KEYS.HISTORY, bundle.history as ApplicationHistoryEntry[]);
    await setStorageValue(STORAGE_KEYS.QA_MEMORY, bundle.learnedQAs as LearnedQAEntry[]);

    return {
      resumesCount: bundle.resumes.length,
      historyCount: bundle.history.length,
      apiKeyRestored: anyRestoredKey,
    };
  }

  // Merge mode: combine resumes & history by id, fill empty profile fields
  const [currentProfile, currentResumes, currentHistory] = await Promise.all([
    getCandidateProfile(),
    getResumes(),
    getApplicationHistory(),
  ]);

  const mergedProfile: CandidateProfile = { ...currentProfile };
  for (const [k, v] of Object.entries(bundle.profile)) {
    const key = k as keyof CandidateProfile;
    if (typeof v === 'string' && v.trim() && !(mergedProfile[key] as string)?.trim()) {
      (mergedProfile as unknown as Record<string, unknown>)[key] = v;
    } else if (Array.isArray(v) && v.length > 0 && (mergedProfile[key] as unknown[]).length === 0) {
      (mergedProfile as unknown as Record<string, unknown>)[key] = v;
    }
  }
  await saveCandidateProfile(mergedProfile);

  const resumeById = new Map(currentResumes.map((r) => [r.id, r]));
  for (const r of bundle.resumes) {
    if (!resumeById.has(r.id)) {
      resumeById.set(r.id, r as ResumeRecord);
    }
  }
  const mergedResumes = Array.from(resumeById.values());
  await setStorageValue(STORAGE_KEYS.RESUMES, mergedResumes);
  if (!((await getActiveResumeId())) && bundle.activeResumeId) {
    await setActiveResumeId(bundle.activeResumeId);
  }

  const historyById = new Map(currentHistory.map((h) => [h.id, h]));
  for (const h of bundle.history) {
    if (!historyById.has(h.id)) {
      historyById.set(h.id, h as ApplicationHistoryEntry);
    }
  }
  const mergedHistory = Array.from(historyById.values());
  await setStorageValue(STORAGE_KEYS.HISTORY, mergedHistory);

  const currentQAs = await getLearnedQAs();
  const qaByNorm = new Map(currentQAs.map((q) => [q.normalizedQuestion, q]));
  for (const qa of bundle.learnedQAs) {
    if (!qaByNorm.has(qa.normalizedQuestion)) {
      qaByNorm.set(qa.normalizedQuestion, qa as LearnedQAEntry);
    }
  }
  await setStorageValue(STORAGE_KEYS.QA_MEMORY, Array.from(qaByNorm.values()));

  await saveAISettings({
    ...bundle.settings,
    geminiApiKey: nextGeminiKey,
    openaiApiKey: nextOpenaiKey,
    anthropicApiKey: nextAnthropicKey,
  });

  return {
    resumesCount: mergedResumes.length,
    historyCount: mergedHistory.length,
    apiKeyRestored: anyRestoredKey,
  };
}
