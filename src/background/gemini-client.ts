import { DEFAULT_GEMINI_MODEL } from '../shared/constants';
import { getAISettings } from '../storage/settings-storage';
import { logger } from '../utils/logger';

export class GeminiAPIError extends Error {
  readonly status?: number;
  readonly code: 'MISSING_KEY' | 'NO_CONSENT' | 'INVALID_KEY' | 'RATE_LIMIT' | 'MODEL_NOT_FOUND' | 'NETWORK' | 'BAD_RESPONSE';

  constructor(
    message: string,
    code: GeminiAPIError['code'],
    status?: number,
  ) {
    super(message);
    this.name = 'GeminiAPIError';
    this.code = code;
    this.status = status;
  }
}

interface GeminiCandidateResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

export async function callGeminiJSON(
  prompt: string,
  options: { requireConsent?: boolean; maxRetries?: number } = {},
): Promise<string> {
  const { requireConsent = true, maxRetries = 2 } = options;
  const settings = await getAISettings();

  if (!settings.geminiApiKey) {
    throw new GeminiAPIError(
      'Gemini API key is not configured. Add it in AI Settings.',
      'MISSING_KEY',
    );
  }

  if (requireConsent && !settings.aiConsentGranted) {
    throw new GeminiAPIError(
      'Please grant AI data-sharing consent in AI Settings before sending profile or resume data to Gemini.',
      'NO_CONSENT',
    );
  }

  const model = settings.model || DEFAULT_GEMINI_MODEL;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(settings.geminiApiKey)}`;

  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json',
          },
        }),
      });

      if (response.status === 400 || response.status === 401 || response.status === 403) {
        throw new GeminiAPIError(
          'Invalid Gemini API key or unauthorized request. Please verify your key in AI Settings.',
          'INVALID_KEY',
          response.status,
        );
      }

      if (response.status === 404) {
        throw new GeminiAPIError(
          `Selected Gemini model "${model}" was not found. Choose another model in AI Settings.`,
          'MODEL_NOT_FOUND',
          response.status,
        );
      }

      if (response.status === 429) {
        if (attempt < maxRetries) {
          await new Promise((r) => setTimeout(r, 1000 * Math.pow(2, attempt)));
          continue;
        }
        throw new GeminiAPIError(
          'Gemini API rate limit exceeded. Please wait a moment and try again.',
          'RATE_LIMIT',
          429,
        );
      }

      if (!response.ok) {
        throw new GeminiAPIError(
          `Gemini API request failed with status ${response.status}.`,
          'BAD_RESPONSE',
          response.status,
        );
      }

      const data = (await response.json()) as GeminiCandidateResponse;
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) {
        throw new GeminiAPIError('Gemini returned an empty response.', 'BAD_RESPONSE');
      }
      return text;
    } catch (err) {
      if (err instanceof GeminiAPIError) {
        if (err.code !== 'RATE_LIMIT') throw err;
        lastError = err;
      } else {
        lastError = new GeminiAPIError(
          err instanceof Error ? err.message : 'Network error calling Gemini API',
          'NETWORK',
        );
        if (attempt < maxRetries) {
          await new Promise((r) => setTimeout(r, 700));
          continue;
        }
      }
    }
  }

  logger.error('GeminiClient', 'Request failed after retries', lastError);
  throw lastError ?? new GeminiAPIError('Unknown Gemini error', 'BAD_RESPONSE');
}

export async function testGeminiConnection(): Promise<{ ok: boolean; model: string; message: string }> {
  const settings = await getAISettings();
  if (!settings.geminiApiKey) {
    return { ok: false, model: settings.model, message: 'No API key configured.' };
  }
  const raw = await callGeminiJSON('Return {"status":"ok"} as JSON.', {
    requireConsent: false,
    maxRetries: 0,
  });
  return {
    ok: raw.includes('ok'),
    model: settings.model,
    message: `Connected to ${settings.model}`,
  };
}
