import { AI_PROVIDER_LABELS, DEFAULT_MODEL_BY_PROVIDER } from '../shared/constants';
import { AIProvider } from '../shared/types';
import { getAISettings, getProviderApiKey } from '../storage/settings-storage';
import { logger } from '../utils/logger';

export type AIErrorCode =
  | 'MISSING_KEY'
  | 'NO_CONSENT'
  | 'INVALID_KEY'
  | 'RATE_LIMIT'
  | 'MODEL_NOT_FOUND'
  | 'NETWORK'
  | 'BAD_RESPONSE';

export class AIAPIError extends Error {
  readonly status?: number;
  readonly code: AIErrorCode;

  constructor(message: string, code: AIErrorCode, status?: number) {
    super(message);
    this.name = 'AIAPIError';
    this.code = code;
    this.status = status;
  }
}

interface ProviderRequestSpec {
  endpoint: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
  extractText: (data: unknown) => string | undefined;
}

function buildProviderRequest(
  provider: AIProvider,
  model: string,
  apiKey: string,
  prompt: string,
): ProviderRequestSpec {
  switch (provider) {
    case 'openai': {
      const isReasoning = model.startsWith('o1') || model.startsWith('o3');
      const body: Record<string, unknown> = {
        model,
        messages: [{ role: 'user', content: prompt }],
        response_format: { type: 'json_object' },
      };
      if (!isReasoning) {
        body.temperature = 0.2;
      }
      return {
        endpoint: 'https://api.openai.com/v1/chat/completions',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body,
        extractText: (data) => {
          const d = data as { choices?: Array<{ message?: { content?: string } }> };
          return d.choices?.[0]?.message?.content;
        },
      };
    }

    case 'anthropic':
      return {
        endpoint: 'https://api.anthropic.com/v1/messages',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: {
          model,
          max_tokens: 4096,
          temperature: 0.2,
          messages: [{ role: 'user', content: prompt }],
        },
        extractText: (data) => {
          const d = data as { content?: Array<{ type?: string; text?: string }> };
          return d.content?.find((block) => block.type === 'text')?.text;
        },
      };

    case 'gemini':
    default:
      return {
        endpoint: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        headers: { 'Content-Type': 'application/json' },
        body: {
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json',
          },
        },
        extractText: (data) => {
          const d = data as {
            candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          };
          return d.candidates?.[0]?.content?.parts?.[0]?.text;
        },
      };
  }
}

/**
 * Sends a prompt to the configured AI provider (Gemini, OpenAI/ChatGPT, or Anthropic/Claude)
 * and returns the raw text response.
 */
export async function callAIJSON(
  prompt: string,
  options: { requireConsent?: boolean; maxRetries?: number; providerOverride?: AIProvider } = {},
): Promise<string> {
  const { requireConsent = true, maxRetries = 2, providerOverride } = options;
  const settings = await getAISettings();
  const provider: AIProvider = providerOverride ?? settings.provider ?? 'gemini';
  const providerLabel = AI_PROVIDER_LABELS[provider];
  const apiKey = getProviderApiKey(settings, provider).trim();

  if (!apiKey) {
    throw new AIAPIError(
      `${providerLabel} API key is not configured. Add it in AI Settings.`,
      'MISSING_KEY',
    );
  }

  if (requireConsent && !settings.aiConsentGranted) {
    throw new AIAPIError(
      `Please grant AI data-sharing consent in AI Settings before sending profile or resume data to ${providerLabel}.`,
      'NO_CONSENT',
    );
  }

  const model = settings.model || DEFAULT_MODEL_BY_PROVIDER[provider];
  const spec = buildProviderRequest(provider, model, apiKey, prompt);
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(spec.endpoint, {
        method: 'POST',
        headers: spec.headers,
        body: JSON.stringify(spec.body),
      });

      if (response.status === 400 || response.status === 401 || response.status === 403) {
        throw new AIAPIError(
          `Invalid ${providerLabel} API key or unauthorized request. Please verify your key in AI Settings.`,
          'INVALID_KEY',
          response.status,
        );
      }

      if (response.status === 404) {
        throw new AIAPIError(
          `Selected ${providerLabel} model "${model}" was not found. Choose another model in AI Settings.`,
          'MODEL_NOT_FOUND',
          response.status,
        );
      }

      if (response.status === 429) {
        if (attempt < maxRetries) {
          await new Promise((r) => setTimeout(r, 1000 * Math.pow(2, attempt)));
          continue;
        }
        throw new AIAPIError(
          `${providerLabel} API rate limit exceeded. Please wait a moment and try again.`,
          'RATE_LIMIT',
          429,
        );
      }

      if (!response.ok) {
        throw new AIAPIError(
          `${providerLabel} API request failed with status ${response.status}.`,
          'BAD_RESPONSE',
          response.status,
        );
      }

      const data = await response.json();
      const text = spec.extractText(data);
      if (!text) {
        throw new AIAPIError(`${providerLabel} returned an empty response.`, 'BAD_RESPONSE');
      }
      return text;
    } catch (err) {
      if (err instanceof AIAPIError) {
        if (err.code !== 'RATE_LIMIT') throw err;
        lastError = err;
      } else {
        lastError = new AIAPIError(
          err instanceof Error ? err.message : `Network error calling ${providerLabel} API`,
          'NETWORK',
        );
        if (attempt < maxRetries) {
          await new Promise((r) => setTimeout(r, 700));
          continue;
        }
      }
    }
  }

  logger.error('AIClient', `${providerLabel} request failed after retries`, lastError);
  throw lastError ?? new AIAPIError(`Unknown ${providerLabel} error`, 'BAD_RESPONSE');
}

export async function testAIConnection(): Promise<{
  ok: boolean;
  model: string;
  message: string;
}> {
  const settings = await getAISettings();
  const provider: AIProvider = settings.provider ?? 'gemini';
  const providerLabel = AI_PROVIDER_LABELS[provider];
  const apiKey = getProviderApiKey(settings, provider).trim();
  const model = settings.model || DEFAULT_MODEL_BY_PROVIDER[provider];

  if (!apiKey) {
    return { ok: false, model, message: `No ${providerLabel} API key configured.` };
  }

  const raw = await callAIJSON('Return {"status":"ok"} as JSON.', {
    requireConsent: false,
    maxRetries: 0,
  });

  return {
    ok: raw.includes('ok'),
    model,
    message: `Connected to ${providerLabel} (${model})`,
  };
}
