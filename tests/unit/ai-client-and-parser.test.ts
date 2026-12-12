import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  parseCustomAnswersAIResponse,
  parseFieldMappingAIResponse,
  parseJobDescriptionAIResponse,
} from '../../src/ai/response-parser';
import { callAIJSON } from '../../src/background/ai-client';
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

  it('calls OpenAI ChatGPT endpoint when provider is openai', async () => {
    await saveAISettings({
      provider: 'openai',
      openaiApiKey: 'sk-test-openai-key',
      model: 'gpt-4o-mini',
      aiConsentGranted: true,
    });

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        choices: [{ message: { content: '{"status":"ok"}' } }],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await callAIJSON('Return {"status":"ok"}');
    expect(res).toBe('{"status":"ok"}');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.openai.com/v1/chat/completions',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer sk-test-openai-key',
        }),
      }),
    );
  });

  it('calls Anthropic Claude endpoint when provider is anthropic', async () => {
    await saveAISettings({
      provider: 'anthropic',
      anthropicApiKey: 'sk-ant-test-key',
      model: 'claude-sonnet-4-20250514',
      aiConsentGranted: true,
    });

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        content: [{ type: 'text', text: '{"status":"ok"}' }],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await callAIJSON('Return {"status":"ok"}');
    expect(res).toBe('{"status":"ok"}');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.anthropic.com/v1/messages',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          'x-api-key': 'sk-ant-test-key',
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        }),
      }),
    );
  });
});
