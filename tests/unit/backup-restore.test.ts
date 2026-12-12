import { describe, it, expect, beforeEach } from 'vitest';
import { EMPTY_PROFILE } from '../../src/shared/constants';
import { saveCandidateProfile, getCandidateProfile, clearCandidateProfile } from '../../src/storage/profile-storage';
import { saveResume, getResumes, setActiveResumeId } from '../../src/storage/resume-storage';
import { saveAISettings, getAISettings } from '../../src/storage/settings-storage';
import { addApplicationHistoryEntry, clearApplicationHistory, getApplicationHistory } from '../../src/storage/history-storage';
import { exportAllData, restoreAllData } from '../../src/storage/backup-storage';
import { STORAGE_KEYS } from '../../src/shared/constants';
import { setStorageValue } from '../../src/storage/storage-adapter';

describe('Backup & Restore', () => {
  beforeEach(async () => {
    await clearCandidateProfile();
    await setStorageValue(STORAGE_KEYS.RESUMES, []);
    await setActiveResumeId(null);
    await clearApplicationHistory();
    await saveAISettings({
      geminiApiKey: 'AIzaSecretLocalKey12345678901234',
      model: 'gemini-2.5-flash',
      aiConsentGranted: true,
    });
  });

  it('exports all data and omits API key by default', async () => {
    await saveCandidateProfile({ ...EMPTY_PROFILE, fullName: 'Ada Lovelace', email: 'ada@example.com' });
    await saveResume({
      id: 'res-1',
      name: 'Backend Resume',
      category: 'Backend',
      fileName: 'ada.pdf',
      fileType: 'pdf',
      rawText: 'Ada Lovelace resume text',
      extractedProfile: { fullName: 'Ada Lovelace' },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    await setActiveResumeId('res-1');
    await addApplicationHistoryEntry({
      companyName: 'Acme',
      jobTitle: 'Engineer',
      website: 'boards.greenhouse.io',
      atsPlatform: 'greenhouse',
      fieldsDetected: 8,
      fieldsFilled: 7,
      fieldsSkipped: 1,
    });

    const bundleWithoutKey = await exportAllData(false);
    expect(bundleWithoutKey.version).toBe(1);
    expect(bundleWithoutKey.profile.fullName).toBe('Ada Lovelace');
    expect(bundleWithoutKey.resumes).toHaveLength(1);
    expect(bundleWithoutKey.history).toHaveLength(1);
    expect(bundleWithoutKey.settings.geminiApiKey).toBe('');

    const bundleWithKey = await exportAllData(true);
    expect(bundleWithKey.settings.geminiApiKey).toBe('AIzaSecretLocalKey12345678901234');
  });

  it('restores complete backup in replace mode while preserving local API key if omitted', async () => {
    await saveCandidateProfile({ ...EMPTY_PROFILE, fullName: 'Original User', email: 'orig@example.com' });
    const backup = await exportAllData(false);

    // Mutate storage
    await saveCandidateProfile({ ...EMPTY_PROFILE, fullName: 'Changed User', email: 'changed@example.com' });
    await saveAISettings({ geminiApiKey: 'AIzaExistingLocalKey999999999999' });

    const summary = await restoreAllData(JSON.stringify(backup), 'replace');
    expect(summary.apiKeyRestored).toBe(false);

    const restoredProfile = await getCandidateProfile();
    expect(restoredProfile.fullName).toBe('Original User');

    const settings = await getAISettings();
    expect(settings.geminiApiKey).toBe('AIzaExistingLocalKey999999999999');
  });

  it('merges backup into existing data without overwriting populated fields', async () => {
    await saveCandidateProfile({ ...EMPTY_PROFILE, fullName: 'Existing Name', email: '' });
    const backupBundle = {
      version: 1,
      exportedAt: new Date().toISOString(),
      profile: { ...EMPTY_PROFILE, fullName: 'Backup Name', email: 'backup@example.com' },
      resumes: [
        {
          id: 'res-backup',
          name: 'ML Resume',
          category: 'ML',
          fileName: 'ml.docx',
          fileType: 'docx',
          rawText: 'ML Engineer',
          extractedProfile: {},
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ],
      activeResumeId: 'res-backup',
      settings: {
        geminiApiKey: '',
        model: 'gemini-2.5-flash',
        aiConsentGranted: true,
        overwriteExistingFields: false,
        autoFillHighConfidenceThreshold: 0.85,
      },
      history: [],
    };

    await restoreAllData(JSON.stringify(backupBundle), 'merge');

    const mergedProfile = await getCandidateProfile();
    expect(mergedProfile.fullName).toBe('Existing Name');
    expect(mergedProfile.email).toBe('backup@example.com');

    const resumes = await getResumes();
    expect(resumes.some((r) => r.id === 'res-backup')).toBe(true);
    expect((await getApplicationHistory()).length).toBe(0);
  });

  it('rejects invalid JSON or malformed backup schemas without modifying storage', async () => {
    await saveCandidateProfile({ ...EMPTY_PROFILE, fullName: 'Safe User' });

    await expect(restoreAllData('{bad json')).rejects.toThrow();
    await expect(restoreAllData(JSON.stringify({ version: 99 }))).rejects.toThrow();

    const profile = await getCandidateProfile();
    expect(profile.fullName).toBe('Safe User');
  });
});
