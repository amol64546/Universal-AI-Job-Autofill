import { classifyFieldsWithAI } from '../ai/field-classifier';
import {
  analyzeJobDescriptionWithAI,
  generateCustomAnswersWithAI,
  parseResumeWithAI,
} from '../ai/answer-generator';
import { ExtensionMessage } from '../shared/types';
import { testGeminiConnection } from './gemini-client';
import { logger } from '../utils/logger';

export async function handleExtensionMessage(message: ExtensionMessage) {
  try {
    switch (message.type) {
      case 'AI_TEST_CONNECTION': {
        const result = await testGeminiConnection();
        return { ok: true, data: result };
      }
      case 'AI_PARSE_RESUME': {
        const parsed = await parseResumeWithAI(message.payload.rawText);
        return { ok: true, data: parsed };
      }
      case 'AI_MAP_FIELDS': {
        const mappings = await classifyFieldsWithAI(
          message.payload.fields,
          message.payload.profileKeys,
        );
        return { ok: true, data: mappings };
      }
      case 'AI_ANALYZE_JD': {
        const jd = await analyzeJobDescriptionWithAI(message.payload.rawText);
        return { ok: true, data: jd };
      }
      case 'AI_GENERATE_ANSWERS': {
        const answers = await generateCustomAnswersWithAI(
          message.payload.questions,
          message.payload.profile,
          message.payload.resumeText,
          message.payload.jobDescription,
        );
        return { ok: true, data: answers };
      }
      default:
        return { ok: false, error: `Unsupported background message type` };
    }
  } catch (err) {
    logger.error('MessageHandler', 'Error handling message', err);
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unexpected background error',
    };
  }
}
