import { CandidateProfile, FieldMapping, LearnedQAEntry, NormalizedField, ResumeRecord } from '../shared/types';
import { findBestLearnedQAMatch } from '../storage/qa-memory-storage';
import { HIGH_CONFIDENCE_THRESHOLD } from '../utils/confidence';

interface SynonymRule {
  profileKey: string;
  exactTerms: string[];
  partialTerms: string[];
}

const SYNONYM_RULES: SynonymRule[] = [
  {
    profileKey: 'firstName',
    exactTerms: ['first name', 'legal first name', 'given name', 'fname', 'first_name'],
    partialTerms: ['first name', 'given name'],
  },
  {
    profileKey: 'lastName',
    exactTerms: ['last name', 'legal last name', 'family name', 'surname', 'lname', 'last_name'],
    partialTerms: ['last name', 'surname', 'family name'],
  },
  {
    profileKey: 'fullName',
    exactTerms: ['full name', 'name', 'candidate name', 'your name', 'legal name'],
    partialTerms: ['full name', 'your name'],
  },
  {
    profileKey: 'email',
    exactTerms: ['email', 'email address', 'e-mail', 'primary email'],
    partialTerms: ['email'],
  },
  {
    profileKey: 'phone',
    exactTerms: ['phone', 'phone number', 'mobile', 'mobile number', 'telephone', 'contact number'],
    partialTerms: ['phone', 'mobile', 'telephone'],
  },
  {
    profileKey: 'currentCity',
    exactTerms: ['city', 'current city', 'location city', 'town'],
    partialTerms: ['current city', 'city'],
  },
  {
    profileKey: 'currentCountry',
    exactTerms: ['country', 'current country', 'country of residence'],
    partialTerms: ['country'],
  },
  {
    profileKey: 'linkedinUrl',
    exactTerms: ['linkedin', 'linkedin url', 'linkedin profile', 'linkedin profile url'],
    partialTerms: ['linkedin'],
  },
  {
    profileKey: 'githubUrl',
    exactTerms: ['github', 'github url', 'github profile', 'github username'],
    partialTerms: ['github'],
  },
  {
    profileKey: 'portfolioUrl',
    exactTerms: ['portfolio', 'portfolio url', 'website', 'personal website', 'blog'],
    partialTerms: ['portfolio', 'personal website'],
  },
  {
    profileKey: 'currentJobTitle',
    exactTerms: ['current job title', 'job title', 'current role', 'current title', 'designation'],
    partialTerms: ['current title', 'current role', 'job title'],
  },
  {
    profileKey: 'totalExperience',
    exactTerms: ['years of experience', 'total experience', 'total years of experience', 'experience years'],
    partialTerms: ['years of experience', 'total experience'],
  },
  {
    profileKey: 'currentCompany',
    exactTerms: ['current company', 'current employer', 'employer', 'company name', 'organization'],
    partialTerms: ['current company', 'current employer'],
  },
  {
    profileKey: 'previousCompany',
    exactTerms: ['previous company', 'previous employer', 'last company'],
    partialTerms: ['previous company', 'previous employer'],
  },
  {
    profileKey: 'currentCTC',
    exactTerms: ['current ctc', 'current salary', 'current compensation', 'present salary'],
    partialTerms: ['current salary', 'current ctc', 'current compensation'],
  },
  {
    profileKey: 'expectedCTC',
    exactTerms: ['expected ctc', 'expected salary', 'desired salary', 'salary expectations', 'compensation expectations'],
    partialTerms: ['expected salary', 'desired salary', 'expected ctc', 'salary expectation'],
  },
  {
    profileKey: 'noticePeriod',
    exactTerms: ['notice period', 'current notice period', 'notice'],
    partialTerms: ['notice period'],
  },
  {
    profileKey: 'availabilityToJoin',
    exactTerms: ['availability', 'availability to join', 'earliest start date', 'when can you start', 'start date'],
    partialTerms: ['earliest start', 'when can you start', 'availability to join'],
  },
  {
    profileKey: 'preferredEmploymentType',
    exactTerms: ['employment type', 'preferred employment type', 'job type', 'work type'],
    partialTerms: ['employment type'],
  },
  {
    profileKey: 'preferredWorkLocation',
    exactTerms: ['preferred location', 'preferred work location', 'work location'],
    partialTerms: ['preferred location', 'preferred work location'],
  },
  {
    profileKey: 'workAuthorization',
    exactTerms: [
      'work authorization',
      'authorized to work',
      'are you authorized to work',
      'are you currently authorized to work',
      'visa sponsorship',
      'require sponsorship',
    ],
    partialTerms: ['authorized to work', 'work authorization', 'visa sponsorship', 'require sponsorship'],
  },
  {
    profileKey: 'relocationPreference',
    exactTerms: ['willing to relocate', 'relocation', 'open to relocation', 'relocation preference'],
    partialTerms: ['relocate', 'relocation'],
  },
  {
    profileKey: 'remoteWorkPreference',
    exactTerms: ['remote work', 'remote preference', 'work remotely', 'remote work preference'],
    partialTerms: ['remote work', 'work remotely'],
  },
  {
    profileKey: 'degree',
    exactTerms: ['degree', 'highest degree', 'education degree'],
    partialTerms: ['degree'],
  },
  {
    profileKey: 'university',
    exactTerms: ['university', 'school', 'college', 'institution', 'university name'],
    partialTerms: ['university', 'college', 'school'],
  },
  {
    profileKey: 'graduationYear',
    exactTerms: ['graduation year', 'year of graduation', 'end year'],
    partialTerms: ['graduation year'],
  },
];

export function getProfileValueByKey(profile: CandidateProfile, key: string): string {
  switch (key) {
    case 'degree':
      return profile.education[0]?.degree ?? '';
    case 'university':
      return profile.education[0]?.university ?? '';
    case 'graduationYear':
      return profile.education[0]?.graduationYear ?? '';
    case 'programmingLanguages':
      return profile.programmingLanguages.join(', ');
    case 'frameworks':
      return profile.frameworks.join(', ');
    case 'databases':
      return profile.databases.join(', ');
    case 'cloudTechnologies':
      return profile.cloudTechnologies.join(', ');
    case 'toolsAndTechnologies':
      return profile.toolsAndTechnologies.join(', ');
    default: {
      const val = (profile as unknown as Record<string, unknown>)[key];
      if (typeof val === 'string') return val;
      if (profile.additionalInfo && typeof profile.additionalInfo[key] === 'string') {
        return profile.additionalInfo[key];
      }
      return '';
    }
  }
}

function normalizeLabel(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function mapFieldDeterministically(
  field: NormalizedField,
  profile: CandidateProfile,
  threshold = HIGH_CONFIDENCE_THRESHOLD,
  learnedQAs: LearnedQAEntry[] = [],
  activeResume: ResumeRecord | null = null,
): FieldMapping {
  if (field.type === 'file') {
    const contextText = `${field.label} ${field.name} ${field.id} ${field.surroundingText}`.toLowerCase();
    const looksLikeResume = /\b(resume|cv|curriculum vitae|upload)\b/.test(contextText) || !contextText.trim();
    if (looksLikeResume && activeResume?.fileBase64) {
      return {
        fieldId: field.fieldId,
        profileKey: 'RESUME_FILE',
        suggestedValue: activeResume.fileName,
        confidence: 0.94,
        source: 'context',
        reason: `Attach selected resume "${activeResume.fileName}"`,
        requiresUserConfirmation: false,
        accepted: true,
        skipped: false,
      };
    }
    return {
      fieldId: field.fieldId,
      profileKey: 'FILE_UPLOAD',
      suggestedValue: '',
      confidence: 0,
      source: 'unmapped',
      reason: activeResume
        ? 'Re-upload resume in Resume Manager to enable auto-attach'
        : 'Upload a resume in Resume Manager to auto-attach',
      requiresUserConfirmation: true,
      requiresUserInput: true,
      accepted: false,
      skipped: true,
    };
  }

  const questionCandidate = field.label || field.placeholder || field.name;

  if (field.isCustomQuestion) {
    const learned = findBestLearnedQAMatch(questionCandidate, learnedQAs);
    if (learned) {
      return {
        fieldId: field.fieldId,
        profileKey: 'LEARNED_QA',
        suggestedValue: learned.entry.answer,
        confidence: learned.confidence,
        source: 'learned',
        reason: `Matched previously saved answer for "${learned.entry.question}"`,
        requiresUserConfirmation: !learned.exact || learned.confidence < threshold,
        accepted: learned.exact && learned.confidence >= threshold,
        skipped: false,
      };
    }

    return {
      fieldId: field.fieldId,
      profileKey: 'CUSTOM_QUESTION',
      suggestedValue: '',
      confidence: 0,
      source: 'unmapped',
      reason: 'Open-ended custom question detected; use AI Assistant or enter manually',
      requiresUserConfirmation: true,
      requiresUserInput: true,
      accepted: false,
      skipped: false,
    };
  }

  const labelNorm = normalizeLabel(field.label);
  const nameNorm = normalizeLabel(field.name);
  const idNorm = normalizeLabel(field.id);
  const placeholderNorm = normalizeLabel(field.placeholder);
  const candidates = [labelNorm, placeholderNorm, nameNorm, idNorm].filter(Boolean);

  // 1. Exact label/synonym match
  for (const rule of SYNONYM_RULES) {
    for (const candidate of candidates) {
      if (rule.exactTerms.includes(candidate)) {
        const val = getProfileValueByKey(profile, rule.profileKey);
        const confidence = candidate === labelNorm ? 0.96 : 0.9;
        return {
          fieldId: field.fieldId,
          profileKey: rule.profileKey,
          suggestedValue: val,
          confidence,
          source: candidate === labelNorm ? 'exact' : 'synonym',
          reason: `Matched "${field.label || field.name}" to ${rule.profileKey}`,
          requiresUserConfirmation: confidence < threshold || !val,
          requiresUserInput: !val,
          accepted: confidence >= threshold && Boolean(val),
          skipped: false,
        };
      }
    }
  }

  // 2. Partial synonym match
  for (const rule of SYNONYM_RULES) {
    for (const candidate of candidates) {
      if (rule.partialTerms.some((term) => candidate.includes(term))) {
        const val = getProfileValueByKey(profile, rule.profileKey);
        const confidence = 0.86;
        return {
          fieldId: field.fieldId,
          profileKey: rule.profileKey,
          suggestedValue: val,
          confidence,
          source: 'synonym',
          reason: `Synonym match for "${field.label || field.name}" -> ${rule.profileKey}`,
          requiresUserConfirmation: confidence < threshold || !val,
          requiresUserInput: !val,
          accepted: confidence >= threshold && Boolean(val),
          skipped: false,
        };
      }
    }
  }

  // 3. Field type & context fallback
  if (field.type === 'email') {
    const val = profile.email;
    return {
      fieldId: field.fieldId,
      profileKey: 'email',
      suggestedValue: val,
      confidence: 0.92,
      source: 'context',
      reason: 'Inferred from input type="email"',
      requiresUserConfirmation: !val,
      requiresUserInput: !val,
      accepted: Boolean(val),
      skipped: false,
    };
  }

  if (field.type === 'tel') {
    const val = profile.phone;
    return {
      fieldId: field.fieldId,
      profileKey: 'phone',
      suggestedValue: val,
      confidence: 0.88,
      source: 'context',
      reason: 'Inferred from input type="tel"',
      requiresUserConfirmation: !val,
      requiresUserInput: !val,
      accepted: Boolean(val),
      skipped: false,
    };
  }

  const learned = findBestLearnedQAMatch(questionCandidate, learnedQAs);
  if (learned) {
    return {
      fieldId: field.fieldId,
      profileKey: 'LEARNED_QA',
      suggestedValue: learned.entry.answer,
      confidence: learned.confidence,
      source: 'learned',
      reason: `Matched previously saved answer for "${learned.entry.question}"`,
      requiresUserConfirmation: !learned.exact || learned.confidence < threshold,
      accepted: learned.exact && learned.confidence >= threshold,
      skipped: false,
    };
  }

  return {
    fieldId: field.fieldId,
    profileKey: 'UNKNOWN',
    suggestedValue: '',
    confidence: 0.1,
    source: 'unmapped',
    reason: 'No deterministic match found; AI mapping recommended',
    requiresUserConfirmation: true,
    requiresUserInput: true,
    accepted: false,
    skipped: false,
  };
}

export function mapAllFieldsDeterministically(
  fields: NormalizedField[],
  profile: CandidateProfile,
  threshold = HIGH_CONFIDENCE_THRESHOLD,
  learnedQAs: LearnedQAEntry[] = [],
  activeResume: ResumeRecord | null = null,
): FieldMapping[] {
  return fields.map((field) =>
    mapFieldDeterministically(field, profile, threshold, learnedQAs, activeResume),
  );
}
