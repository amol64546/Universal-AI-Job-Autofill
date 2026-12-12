import { AIAPIError, callAIJSON, testAIConnection } from './ai-client';

export { AIAPIError as GeminiAPIError };

export async function callGeminiJSON(
  prompt: string,
  options: { requireConsent?: boolean; maxRetries?: number } = {},
): Promise<string> {
  return callAIJSON(prompt, { ...options, providerOverride: 'gemini' });
}

export async function testGeminiConnection(): Promise<{
  ok: boolean;
  model: string;
  message: string;
}> {
  return testAIConnection();
}
