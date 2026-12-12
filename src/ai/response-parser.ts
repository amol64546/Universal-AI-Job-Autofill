import {
  AICustomAnswerResponseSchema,
  AIFieldMappingResponseSchema,
  AIJobDescriptionSchema,
  AIResumeParseSchema,
} from '../shared/validators';

export function extractJsonString(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    return fenceMatch[1].trim();
  }
  return trimmed;
}

export function parseResumeAIResponse(raw: string) {
  const parsed = JSON.parse(extractJsonString(raw));
  return AIResumeParseSchema.parse(parsed);
}

export function parseFieldMappingAIResponse(raw: string) {
  const parsed = JSON.parse(extractJsonString(raw));
  return AIFieldMappingResponseSchema.parse(parsed);
}

export function parseJobDescriptionAIResponse(raw: string) {
  const parsed = JSON.parse(extractJsonString(raw));
  return AIJobDescriptionSchema.parse(parsed);
}

export function parseCustomAnswersAIResponse(raw: string) {
  const parsed = JSON.parse(extractJsonString(raw));
  return AICustomAnswerResponseSchema.parse(parsed);
}
