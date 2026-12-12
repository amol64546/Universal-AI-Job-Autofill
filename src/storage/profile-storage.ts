import { EMPTY_PROFILE, STORAGE_KEYS } from '../shared/constants';
import { CandidateProfile } from '../shared/types';
import { getStorageValue, removeStorageValue, setStorageValue } from './storage-adapter';

export async function getCandidateProfile(): Promise<CandidateProfile> {
  const stored = await getStorageValue<Partial<CandidateProfile>>(STORAGE_KEYS.PROFILE, {});
  return {
    ...EMPTY_PROFILE,
    ...stored,
    education: Array.isArray(stored.education) ? stored.education : [],
    programmingLanguages: Array.isArray(stored.programmingLanguages) ? stored.programmingLanguages : [],
    frameworks: Array.isArray(stored.frameworks) ? stored.frameworks : [],
    databases: Array.isArray(stored.databases) ? stored.databases : [],
    cloudTechnologies: Array.isArray(stored.cloudTechnologies) ? stored.cloudTechnologies : [],
    toolsAndTechnologies: Array.isArray(stored.toolsAndTechnologies) ? stored.toolsAndTechnologies : [],
    additionalInfo: stored.additionalInfo ?? {},
  };
}

export async function saveCandidateProfile(profile: CandidateProfile): Promise<CandidateProfile> {
  const updated: CandidateProfile = {
    ...profile,
    fullName:
      profile.fullName.trim() ||
      [profile.firstName.trim(), profile.lastName.trim()].filter(Boolean).join(' '),
    updatedAt: new Date().toISOString(),
  };
  await setStorageValue(STORAGE_KEYS.PROFILE, updated);
  return updated;
}

export async function mergeProfileFromResume(
  partial: Partial<CandidateProfile>,
  overwriteNonEmpty = false,
): Promise<CandidateProfile> {
  const current = await getCandidateProfile();
  const next: CandidateProfile = { ...current };

  const stringKeys: Array<keyof CandidateProfile> = [
    'fullName',
    'firstName',
    'lastName',
    'email',
    'phone',
    'currentCity',
    'currentCountry',
    'linkedinUrl',
    'githubUrl',
    'portfolioUrl',
    'currentJobTitle',
    'totalExperience',
    'currentCompany',
    'previousCompany',
    'summary',
  ];

  for (const key of stringKeys) {
    const incoming = partial[key];
    if (typeof incoming === 'string' && incoming.trim()) {
      const existing = current[key];
      if (overwriteNonEmpty || (typeof existing === 'string' && !existing.trim())) {
        (next[key] as string) = incoming.trim();
      }
    }
  }

  const arrayKeys: Array<
    'programmingLanguages' | 'frameworks' | 'databases' | 'cloudTechnologies' | 'toolsAndTechnologies'
  > = [
    'programmingLanguages',
    'frameworks',
    'databases',
    'cloudTechnologies',
    'toolsAndTechnologies',
  ];

  for (const key of arrayKeys) {
    const incoming = partial[key];
    if (Array.isArray(incoming) && incoming.length > 0) {
      const merged = new Set([...current[key], ...incoming.map((s) => s.trim()).filter(Boolean)]);
      next[key] = Array.from(merged);
    }
  }

  if (Array.isArray(partial.education) && partial.education.length > 0) {
    if (overwriteNonEmpty || current.education.length === 0) {
      next.education = partial.education;
    }
  }

  return saveCandidateProfile(next);
}

export async function clearCandidateProfile(): Promise<void> {
  await removeStorageValue(STORAGE_KEYS.PROFILE);
}
