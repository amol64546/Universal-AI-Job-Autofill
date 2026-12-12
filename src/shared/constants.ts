import { AIProvider, AISettings, CandidateProfile } from './types';

export const STORAGE_KEYS = {
  PROFILE: 'ujaf_candidate_profile',
  RESUMES: 'ujaf_resumes',
  ACTIVE_RESUME_ID: 'ujaf_active_resume_id',
  SETTINGS: 'ujaf_ai_settings',
  HISTORY: 'ujaf_application_history',
  QA_MEMORY: 'ujaf_learned_qa_memory',
} as const;

export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

export const AI_PROVIDER_LABELS: Record<AIProvider, string> = {
  gemini: 'Google Gemini',
  openai: 'OpenAI (ChatGPT)',
  anthropic: 'Anthropic (Claude)',
};

export const AVAILABLE_MODELS_BY_PROVIDER: Record<
  AIProvider,
  Array<{ id: string; label: string }>
> = {
  gemini: [
    { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (Fast & Recommended)' },
    { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro (Complex Reasoning)' },
    { id: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash' },
  ],
  openai: [
    { id: 'gpt-4o-mini', label: 'GPT-4o mini (Fast & Recommended)' },
    { id: 'gpt-4o', label: 'GPT-4o (Flagship)' },
    { id: 'gpt-4.1-mini', label: 'GPT-4.1 mini' },
    { id: 'gpt-4.1', label: 'GPT-4.1' },
    { id: 'o3-mini', label: 'o3-mini (Reasoning)' },
  ],
  anthropic: [
    { id: 'claude-sonnet-4-20250514', label: 'Claude Sonnet 4 (Recommended)' },
    { id: 'claude-3-5-sonnet-latest', label: 'Claude 3.5 Sonnet' },
    { id: 'claude-3-5-haiku-latest', label: 'Claude 3.5 Haiku (Fast)' },
    { id: 'claude-3-7-sonnet-latest', label: 'Claude 3.7 Sonnet' },
  ],
};

export const AVAILABLE_GEMINI_MODELS = AVAILABLE_MODELS_BY_PROVIDER.gemini;

export const DEFAULT_MODEL_BY_PROVIDER: Record<AIProvider, string> = {
  gemini: DEFAULT_GEMINI_MODEL,
  openai: 'gpt-4o-mini',
  anthropic: 'claude-sonnet-4-20250514',
};

export const DEFAULT_AI_SETTINGS: AISettings = {
  provider: 'gemini',
  geminiApiKey: '',
  openaiApiKey: '',
  anthropicApiKey: '',
  model: DEFAULT_GEMINI_MODEL,
  aiConsentGranted: false,
  overwriteExistingFields: false,
  autoFillHighConfidenceThreshold: 0.85,
};

export const EMPTY_PROFILE: CandidateProfile = {
  fullName: '',
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  currentCity: '',
  currentCountry: '',
  linkedinUrl: '',
  githubUrl: '',
  portfolioUrl: '',
  currentJobTitle: '',
  totalExperience: '',
  currentCompany: '',
  previousCompany: '',
  currentCTC: '',
  expectedCTC: '',
  noticePeriod: '',
  availabilityToJoin: '',
  preferredEmploymentType: '',
  preferredWorkLocation: '',
  programmingLanguages: [],
  frameworks: [],
  databases: [],
  cloudTechnologies: [],
  toolsAndTechnologies: [],
  education: [],
  workAuthorization: '',
  relocationPreference: '',
  remoteWorkPreference: '',
  summary: '',
  additionalInfo: {},
  updatedAt: new Date().toISOString(),
};

export const PROFILE_KEY_LABELS: Record<string, string> = {
  fullName: 'Full Name',
  firstName: 'First Name',
  lastName: 'Last Name',
  email: 'Email',
  phone: 'Phone Number',
  currentCity: 'Current City',
  currentCountry: 'Current Country',
  linkedinUrl: 'LinkedIn URL',
  githubUrl: 'GitHub URL',
  portfolioUrl: 'Portfolio URL',
  currentJobTitle: 'Current Job Title',
  totalExperience: 'Total Years of Experience',
  currentCompany: 'Current Company',
  previousCompany: 'Previous Company',
  currentCTC: 'Current CTC / Salary',
  expectedCTC: 'Expected CTC / Salary',
  noticePeriod: 'Notice Period',
  availabilityToJoin: 'Availability to Join',
  preferredEmploymentType: 'Preferred Employment Type',
  preferredWorkLocation: 'Preferred Work Location',
  programmingLanguages: 'Programming Languages',
  frameworks: 'Frameworks',
  databases: 'Databases',
  cloudTechnologies: 'Cloud Technologies',
  toolsAndTechnologies: 'Tools & Technologies',
  degree: 'Degree',
  university: 'University',
  graduationYear: 'Graduation Year',
  workAuthorization: 'Work Authorization',
  relocationPreference: 'Relocation Preference',
  remoteWorkPreference: 'Remote Work Preference',
  summary: 'Professional Summary',
};
