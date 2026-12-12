import { CandidateProfile, JobDescription } from '../shared/types';
import { callGeminiJSON } from '../background/gemini-client';
import {
  buildCustomQuestionPrompt,
  buildJobDescriptionPrompt,
  buildResumeParsePrompt,
} from './prompt-builder';
import {
  parseCustomAnswersAIResponse,
  parseJobDescriptionAIResponse,
  parseResumeAIResponse,
} from './response-parser';

export async function parseResumeWithAI(rawText: string) {
  const prompt = buildResumeParsePrompt(rawText);
  const raw = await callGeminiJSON(prompt, { requireConsent: true });
  return parseResumeAIResponse(raw);
}

export async function analyzeJobDescriptionWithAI(rawText: string): Promise<JobDescription> {
  const prompt = buildJobDescriptionPrompt(rawText);
  const raw = await callGeminiJSON(prompt, { requireConsent: true });
  const parsed = parseJobDescriptionAIResponse(raw);
  return {
    ...parsed,
    rawText,
  };
}

export async function generateCustomAnswersWithAI(
  questions: Array<{ fieldId: string; question: string; section: string; maxLengthHint?: 'short' | 'medium' | 'long' }>,
  profile: CandidateProfile,
  resumeText: string,
  jobDescription: JobDescription | null,
) {
  if (questions.length === 0) return [];
  const prompt = buildCustomQuestionPrompt(questions, profile, resumeText, jobDescription);
  const raw = await callGeminiJSON(prompt, { requireConsent: true });
  return parseCustomAnswersAIResponse(raw);
}
