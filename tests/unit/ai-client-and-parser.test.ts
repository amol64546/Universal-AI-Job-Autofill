import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  parseCustomAnswersAIResponse,
  parseFieldMappingAIResponse,
  parseJobDescriptionAIResponse,
} from '../../src/ai/response-parser';
import { callGeminiJSON, GeminiAPIError } from '../../src/background/gemini-client';
import { saveAISettings } from '../../src/storage/settings-storage';

describe('AI Response Parser & Gemini Client', () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    await saveAISettings({
      geminiApiKey: 'AIzaTestKey12345678901234567890',
      model: 'gemini-2.5-flash',
      aiConsentGranted: true,
    });
  });

  it('validates structured field mapping JSON and strips markdown fences', () => {
    const raw = '```json\n[{"fieldId":"ujaf-1","profileKey":"currentCompany","confidence":0.95,"reason":"Matches employer","requiresUserConfirmation":false}]\n```';
    const parsed = parseFieldMappingAIResponse(raw);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].profileKey).toBe('currentCompany');
  });

  it('rejects malformed or schema-violating AI responses', () => {
    const invalidConfidence = '[{"fieldId":"ujaf-1","profileKey":"email","confidence":2.5,"reason":"bad","requiresUserConfirmation":false}]';
    expect(() => parseFieldMappingAIResponse(invalidConfidence)).toThrow();

    const invalidJson = 'Not JSON at all';
    expect(() => parseCustomAnswersAIResponse(invalidJson)).toThrow();
  });

  it('validates JD extraction response', () => {
    const raw = JSON.stringify({
      title: 'Backend Engineer',
      company: 'Acme',
      location: 'Remote',
      employmentType: 'Full-time',
      experienceRequirements: '5+ years',
      requiredSkills: ['TypeScript', 'PostgreSQL'],
      responsibilities: ['Build APIs'],
    });
    const jd = parseJobDescriptionAIResponse(raw);
    expect(jd.title).toBe('Backend Engineer');
    expect(jd.requiredSkills).toContain('TypeScript');
  });

  it('throws MISSING_KEY when API key is absent', async () => {
    await saveAISettings({ geminiApiKey: '' });
    await expect(callGeminiJSON('test')).rejects.toMatchObject({
      code: 'MISSING_KEY',
    } satisfies Partial<GeminiAPIError>);
  });

  it('throws NO_CONSENT when consent is not granted', async () => {
    await saveAISettings({ aiConsentGranted: false });
    await expect(callGeminiJSON('test', { requireConsent: true })).rejects.toMatchObject({
      code: 'NO_CONSENT',
    } satisfies Partial<GeminiAPIError>);
  });

  it('throws INVALID_KEY on 401/403 from Gemini API', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
      }),
    );

    await expect(callGeminiJSON('test', { maxRetries: 0 })).rejects.toMatchObject({
      code: 'INVALID_KEY',
      status: 401,
    });
  });

  it('throws RATE_LIMIT on 429 after retries', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 429,
      }),
    );

    await expect(callGeminiJSON('test', { maxRetries: 0 })).rejects.toMatchObject({
      code: 'RATE_LIMIT',
      status: 429,
    });
  });
});
