import { STORAGE_KEYS } from '../shared/constants';
import { ResumeRecord } from '../shared/types';
import { getStorageValue, setStorageValue } from './storage-adapter';

export async function getResumes(): Promise<ResumeRecord[]> {
  return getStorageValue<ResumeRecord[]>(STORAGE_KEYS.RESUMES, []);
}

export async function saveResume(resume: ResumeRecord): Promise<ResumeRecord[]> {
  const resumes = await getResumes();
  const idx = resumes.findIndex((r) => r.id === resume.id);
  const next = [...resumes];
  if (idx >= 0) {
    next[idx] = { ...resume, updatedAt: new Date().toISOString() };
  } else {
    next.unshift(resume);
  }
  await setStorageValue(STORAGE_KEYS.RESUMES, next);
  return next;
}

export async function deleteResume(id: string): Promise<ResumeRecord[]> {
  const resumes = await getResumes();
  const next = resumes.filter((r) => r.id !== id);
  await setStorageValue(STORAGE_KEYS.RESUMES, next);

  const activeId = await getActiveResumeId();
  if (activeId === id) {
    await setActiveResumeId(next[0]?.id ?? null);
  }
  return next;
}

export async function getActiveResumeId(): Promise<string | null> {
  return getStorageValue<string | null>(STORAGE_KEYS.ACTIVE_RESUME_ID, null);
}

export async function setActiveResumeId(id: string | null): Promise<void> {
  await setStorageValue(STORAGE_KEYS.ACTIVE_RESUME_ID, id);
}

export async function getActiveResume(): Promise<ResumeRecord | null> {
  const [resumes, activeId] = await Promise.all([getResumes(), getActiveResumeId()]);
  if (resumes.length === 0) return null;
  if (!activeId) return resumes[0];
  return resumes.find((r) => r.id === activeId) ?? resumes[0];
}
