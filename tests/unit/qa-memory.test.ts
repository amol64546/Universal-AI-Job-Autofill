import { describe, it, expect, beforeEach } from 'vitest';
import { EMPTY_PROFILE } from '../../src/shared/constants';
import { NormalizedField } from '../../src/shared/types';
import {
  clearLearnedQAs,
  findBestLearnedQAMatch,
  getLearnedQAs,
  saveMultipleLearnedQAs,
} from '../../src/storage/qa-memory-storage';
import { mapFieldDeterministically } from '../../src/content/field-mapper';
import { exportAllData, restoreAllData } from '../../src/storage/backup-storage';

describe('Learned Q&A Memory', () => {
  beforeEach(async () => {
    await clearLearnedQAs();
  });

  it('saves answers, ignores NEEDS_USER_INPUT, and upserts on repeated questions', async () => {
    await saveMultipleLearnedQAs([
      { question: 'How many years of React experience do you have?', answer: '5 years' },
      { question: 'What is your favorite book?', answer: 'NEEDS_USER_INPUT: Please provide' },
    ]);

    let entries = await getLearnedQAs();
    expect(entries).toHaveLength(1);
    expect(entries[0].usageCount).toBe(1);

    await saveMultipleLearnedQAs([
      { question: 'How many years of React experience do you have?', answer: '6 years' },
    ]);
    entries = await getLearnedQAs();
    expect(entries).toHaveLength(1);
    expect(entries[0].answer).toBe('6 years');
    expect(entries[0].usageCount).toBe(2);
  });

  it('matches exact and semantically similar questions in field mapper', async () => {
    const entries = await saveMultipleLearnedQAs([
      { question: 'How many years of TypeScript experience do you have?', answer: '4 years' },
    ]);

    const exactMatch = findBestLearnedQAMatch(
      'How many years of TypeScript experience do you have?',
      entries,
    );
    expect(exactMatch?.confidence).toBe(0.95);

    const similarMatch = findBestLearnedQAMatch(
      'How many years experience with TypeScript do you have?',
      entries,
    );
    expect(similarMatch).not.toBeNull();
    expect(similarMatch?.entry.answer).toBe('4 years');

    const customField: NormalizedField = {
      fieldId: 'f-ts',
      type: 'number',
      label: 'How many years of TypeScript experience do you have?',
      placeholder: '',
      name: 'ts_years',
      id: 'ts_years',
      required: true,
      currentValue: '',
      options: [],
      visible: true,
      disabled: false,
      section: '',
      surroundingText: '',
      isCustomQuestion: true,
    };

    const mapping = mapFieldDeterministically(customField, EMPTY_PROFILE, 0.85, entries);
    expect(mapping.source).toBe('learned');
    expect(mapping.profileKey).toBe('LEARNED_QA');
    expect(mapping.suggestedValue).toBe('4 years');
    expect(mapping.accepted).toBe(true);
    const similar = mapFieldDeterministically({
      ...customField, label: 'How many years experience with TypeScript do you have?',
    }, EMPTY_PROFILE, 0.5, entries);
    expect(similar.source).toBe('learned');
    expect(similar.accepted).toBe(false);
    expect(similar.requiresUserConfirmation).toBe(true);
  });

  it('separates C, C++ and C# even for legacy keys and long questions', async () => {
    const question = (lang: string) => 'Describe your recent professional projects using ' + lang;
    const entries = await saveMultipleLearnedQAs(['C', 'C++', 'C#'].map(answer => ({
      question: question(answer), answer,
    })));
    expect(entries).toHaveLength(3);
    for (const entry of entries) {
      entry.normalizedQuestion = question('c').toLowerCase();
      expect(findBestLearnedQAMatch(entry.question, entries)?.entry.answer).toBe(entry.answer);
      expect(findBestLearnedQAMatch(entry.question, entries.filter(e => e !== entry))).toBeNull();
    }
  });

  it('includes learned Q&As in backup export and restore', async () => {
    await saveMultipleLearnedQAs([
      { question: 'Do you have security clearance?', answer: 'No' },
    ]);
    const bundle = await exportAllData(false);
    expect(bundle.learnedQAs).toHaveLength(1);

    await clearLearnedQAs();
    expect(await getLearnedQAs()).toHaveLength(0);

    await restoreAllData(JSON.stringify(bundle), 'replace');
    const restored = await getLearnedQAs();
    expect(restored).toHaveLength(1);
    expect(restored[0].answer).toBe('No');
  });
});
