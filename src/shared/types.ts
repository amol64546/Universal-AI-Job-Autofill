export type ATSPlatform =
  | 'greenhouse'
  | 'lever'
  | 'ashby'
  | 'workday'
  | 'smartrecruiters'
  | 'icims'
  | 'linkedin'
  | 'indeed'
  | 'generic';

export interface EducationEntry {
  id: string;
  degree: string;
  university: string;
  graduationYear: string;
  gpa?: string;
}

export interface CandidateProfile {
  // Personal Information
  fullName: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  currentCity: string;
  currentCountry: string;
  linkedinUrl: string;
  githubUrl: string;
  portfolioUrl: string;

  // Professional Information
  currentJobTitle: string;
  totalExperience: string;
  currentCompany: string;
  previousCompany: string;
  currentCTC: string;
  expectedCTC: string;
  noticePeriod: string;
  availabilityToJoin: string;
  preferredEmploymentType: string;
  preferredWorkLocation: string;

  // Skills
  programmingLanguages: string[];
  frameworks: string[];
  databases: string[];
  cloudTechnologies: string[];
  toolsAndTechnologies: string[];

  // Education
  education: EducationEntry[];

  // Additional Information
  workAuthorization: string;
  relocationPreference: string;
  remoteWorkPreference: string;
  summary: string;
  additionalInfo: Record<string, string>;
  updatedAt: string;
}

export type ProfileFieldKey = keyof Omit<CandidateProfile, 'education' | 'additionalInfo' | 'updatedAt'> | 'degree' | 'university' | 'graduationYear';

export interface ResumeRecord {
  id: string;
  name: string;
  category: string;
  fileName: string;
  fileType: 'pdf' | 'docx' | 'txt';
  mimeType?: string;
  fileBase64?: string;
  rawText: string;
  extractedProfile: Partial<CandidateProfile>;
  createdAt: string;
  updatedAt: string;
}

export type AIProvider = 'gemini' | 'openai' | 'anthropic';

export interface AISettings {
  provider: AIProvider;
  geminiApiKey: string;
  openaiApiKey: string;
  anthropicApiKey: string;
  model: string;
  aiConsentGranted: boolean;
  overwriteExistingFields: boolean;
  autoFillHighConfidenceThreshold: number;
}

export interface ApplicationHistoryEntry {
  id: string;
  companyName: string;
  jobTitle: string;
  website: string;
  atsPlatform: ATSPlatform;
  date: string;
  fieldsDetected: number;
  fieldsFilled: number;
  fieldsSkipped: number;
}

export type NormalizedFieldType =
  | 'text'
  | 'email'
  | 'tel'
  | 'url'
  | 'number'
  | 'date'
  | 'textarea'
  | 'select'
  | 'radio'
  | 'checkbox'
  | 'custom-dropdown'
  | 'autocomplete'
  | 'file'
  | 'unknown';

export interface FieldOption {
  value: string;
  label: string;
}

export interface NormalizedField {
  fieldId: string;
  type: NormalizedFieldType;
  label: string;
  placeholder: string;
  name: string;
  id: string;
  required: boolean;
  currentValue: string;
  options: FieldOption[];
  visible: boolean;
  disabled: boolean;
  section: string;
  surroundingText: string;
  isCustomQuestion: boolean;
}

export type MappingSource = 'exact' | 'synonym' | 'context' | 'learned' | 'ai' | 'unmapped';

export interface LearnedQAEntry {
  id: string;
  question: string;
  normalizedQuestion: string;
  answer: string;
  usageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface FieldMapping {
  fieldId: string;
  profileKey: string; // e.g. 'firstName', 'CUSTOM_QUESTION', or 'UNKNOWN'
  suggestedValue: string;
  confidence: number;
  source: MappingSource;
  reason: string;
  requiresUserConfirmation: boolean;
  requiresUserInput?: boolean;
  sourceFields?: string[];
  accepted: boolean;
  skipped: boolean;
  userEdited?: boolean;
}

export interface JobDescription {
  title: string;
  company: string;
  location: string;
  employmentType: string;
  experienceRequirements: string;
  requiredSkills: string[];
  responsibilities: string[];
  rawText: string;
}

export interface StepInfo {
  isMultiStep: boolean;
  currentStep: number;
  totalSteps: number | null;
  stepLabel: string;
}

export interface ScanResult {
  url: string;
  hostname: string;
  atsPlatform: ATSPlatform;
  fields: NormalizedField[];
  stepInfo: StepInfo;
  jobDescriptionText: string;
  companyGuess: string;
  jobTitleGuess: string;
}

export interface FillInstruction {
  fieldId: string;
  value: string;
  overwriteExisting: boolean;
  fileData?: {
    fileName: string;
    mimeType: string;
    base64: string;
  };
}

export interface FillFieldResult {
  fieldId: string;
  label: string;
  success: boolean;
  skipped: boolean;
  reason?: string;
  finalValue?: string;
}

export interface FillReport {
  totalAttempted: number;
  filledCount: number;
  skippedCount: number;
  failedCount: number;
  results: FillFieldResult[];
}

export type ExtensionMessage =
  | { type: 'SCAN_FORM' }
  | { type: 'PAGE_LEARNING'; url: string; enabled?: boolean }
  | { type: 'FILL_FIELDS'; payload: { instructions: FillInstruction[] } }
  | { type: 'CLEAR_FILLED_FIELDS' }
  | { type: 'HIGHLIGHT_FIELD'; payload: { fieldId: string } }
  | { type: 'AI_TEST_CONNECTION' }
  | { type: 'AI_PARSE_RESUME'; payload: { rawText: string } }
  | {
      type: 'AI_MAP_FIELDS';
      payload: {
        fields: NormalizedField[];
        profileKeys: string[];
        jobDescription?: JobDescription | null;
      };
    }
  | {
      type: 'AI_GENERATE_ANSWERS';
      payload: {
        questions: Array<{ fieldId: string; question: string; section: string; maxLengthHint?: 'short' | 'medium' | 'long' }>;
        profile: CandidateProfile;
        resumeText: string;
        jobDescription: JobDescription | null;
      };
    }
  | { type: 'AI_ANALYZE_JD'; payload: { rawText: string; url: string } };
