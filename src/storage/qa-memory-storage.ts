import { STORAGE_KEYS } from '../shared/constants';
import { LearnedQAEntry } from '../shared/types';
import { getStorageValue, setStorageValue } from './storage-adapter';

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'do', 'does', 'did',
  'you', 'your', 'we', 'our', 'to', 'of', 'in', 'for', 'with', 'on', 'at',
  'please', 'tell', 'us', 'about', 'what', 'which', 'that', 'this',
]);

export function normalizeQuestion(question: string): string {
  return question
    .toLowerCase()
    .replace(/[^\p{L}\p{N}+#\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(normalized: string): Set<string> {
  return new Set(
    normalized
      .split(' ')
      .filter((w) => w.length > 1 && !STOP_WORDS.has(w)),
  );
}

export async function getLearnedQAs(): Promise<LearnedQAEntry[]> {
  const entries = await getStorageValue<LearnedQAEntry[]>(STORAGE_KEYS.QA_MEMORY, []);
  return entries.map(e => ({ ...e, normalizedQuestion: normalizeQuestion(e.question) }));
}

export async function saveMultipleLearnedQAs(
  items: Array<{ question: string; answer: string }>,
): Promise<LearnedQAEntry[]> {
  const existing = await getLearnedQAs();
  const byNorm = new Map(existing.map((e) => [e.normalizedQuestion, e]));
  const now = new Date().toISOString();

  for (const item of items) {
    const cleanQ = item.question.trim();
    const cleanA = item.answer.trim();
    if (!cleanQ || !cleanA || cleanA.startsWith('NEEDS_USER_INPUT')) continue;

    const norm = normalizeQuestion(cleanQ);
    if (!norm) continue;

    const current = byNorm.get(norm);
    if (current) {
      byNorm.set(norm, {
        ...current,
        question: cleanQ,
        answer: cleanA,
        usageCount: current.usageCount + 1,
        updatedAt: now,
      });
    } else {
      byNorm.set(norm, {
        id: crypto.randomUUID(),
        question: cleanQ,
        normalizedQuestion: norm,
        answer: cleanA,
        usageCount: 1,
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  const next = Array.from(byNorm.values()).sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
  await setStorageValue(STORAGE_KEYS.QA_MEMORY, next);
  return next;
}

export async function updateLearnedQA(
  id: string,
  patch: { question?: string; answer?: string },
): Promise<LearnedQAEntry[]> {
  const existing = await getLearnedQAs();
  const next = existing.map((entry) => {
    if (entry.id !== id) return entry;
    const question = patch.question !== undefined ? patch.question.trim() : entry.question;
    return {
      ...entry,
      question,
      normalizedQuestion: normalizeQuestion(question),
      answer: patch.answer !== undefined ? patch.answer : entry.answer,
      updatedAt: new Date().toISOString(),
    };
  });
  await setStorageValue(STORAGE_KEYS.QA_MEMORY, next);
  return next;
}

export async function deleteLearnedQA(id: string): Promise<LearnedQAEntry[]> {
  const existing = await getLearnedQAs();
  const next = existing.filter((e) => e.id !== id);
  await setStorageValue(STORAGE_KEYS.QA_MEMORY, next);
  return next;
}

export async function clearLearnedQAs(): Promise<void> {
  await setStorageValue(STORAGE_KEYS.QA_MEMORY, []);
}

export function findBestLearnedQAMatch(
  questionText: string,
  entries: LearnedQAEntry[],
): { entry: LearnedQAEntry; confidence: number; exact: boolean } | null {
  const norm = normalizeQuestion(questionText);
  if (!norm || entries.length === 0) return null;

  // 1. Exact normalized match
  const exact = entries.find((e) => normalizeQuestion(e.question) === norm);
  if (exact) {
    return { entry: exact, confidence: 0.95, exact: true };
  }

  // 2. High Jaccard similarity on meaningful tokens
  const languages = (text: string) =>
    text.split(' ').filter(t => /[+#]/.test(t) || t === 'c').sort().join(' ');
  const qTokens = tokenize(norm);
  if (qTokens.size < 2) return null;

  let best: { entry: LearnedQAEntry; confidence: number; exact: boolean } | null = null;
  for (const entry of entries) {
    const candidate = normalizeQuestion(entry.question);
    if (languages(candidate) !== languages(norm)) continue;
    const eTokens = tokenize(candidate);
    if (eTokens.size < 2) continue;

    let intersection = 0;
    for (const t of qTokens) {
      if (eTokens.has(t)) intersection++;
    }
    const union = new Set([...qTokens, ...eTokens]).size;
    const jaccard = union > 0 ? intersection / union : 0;

    if (jaccard >= 0.72) {
      const confidence = Math.min(0.9, Number((0.75 + jaccard * 0.15).toFixed(2)));
      if (!best || confidence > best.confidence) {
        best = { entry, confidence, exact: false };
      }
    }
  }

  return best;
}
