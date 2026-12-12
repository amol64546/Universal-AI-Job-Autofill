import { NormalizedField } from '../shared/types';
import { callGeminiJSON } from '../background/gemini-client';
import { buildFieldMappingPrompt } from './prompt-builder';
import { parseFieldMappingAIResponse } from './response-parser';

export async function classifyFieldsWithAI(
  fields: NormalizedField[],
  profileKeys: string[],
) {
  if (fields.length === 0) return [];
  const prompt = buildFieldMappingPrompt(fields, profileKeys);
  const raw = await callGeminiJSON(prompt, { requireConsent: true });
  return parseFieldMappingAIResponse(raw);
}
