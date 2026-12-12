import { NormalizedField } from '../shared/types';
import { getCandidateProfile } from '../storage/profile-storage';
import { getLearnedQAs, saveMultipleLearnedQAs } from '../storage/qa-memory-storage';
import { getAISettings } from '../storage/settings-storage';
import {
  getRegisteredElement,
  getRegisteredRadioGroup,
  scanDocumentForms,
} from './dom-scanner';
import { mapAllFieldsDeterministically } from './field-mapper';
import { isExtensionFilling } from './form-filler';

const LEARNABLE_PROFILE_KEYS = new Set(['UNKNOWN', 'CUSTOM_QUESTION', 'LEARNED_QA']);

function resolveTrackedControl(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof HTMLElement)) return null;

  if (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  ) {
    return target;
  }

  const contentEditable = target.closest<HTMLElement>('[contenteditable="true"]');
  if (contentEditable) return contentEditable;

  const ariaRadio = target.closest<HTMLElement>('[role="radio"]');
  if (ariaRadio) return ariaRadio;

  return null;
}

function findFieldForElement(
  fields: NormalizedField[],
  target: HTMLElement,
): NormalizedField | undefined {
  for (const field of fields) {
    const regEl = getRegisteredElement(field.fieldId);
    if (regEl === target) return field;

    if (field.type === 'radio') {
      const radios = getRegisteredRadioGroup(field.fieldId);
      if (radios?.includes(target as HTMLInputElement)) return field;
      if (regEl?.contains(target)) return field;
    }

    if (regEl?.getAttribute('contenteditable') === 'true' && regEl.contains(target)) {
      return field;
    }
  }
  return undefined;
}

export interface PageQALearner {
  start: () => void;
  stop: () => void;
  flush: () => Promise<void>;
}

/**
 * Listens for user edits and form submissions on the page and saves answers
 * for unknown, custom, or previously learned Q&A fields into Q&A memory.
 */
export function createPageQALearner(
  doc: Document = document,
  options: { debounceMs?: number } = {},
): PageQALearner {
  const debounceMs = options.debounceMs ?? 300;
  const dirtyElements = new Set<HTMLElement>();
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let saveQueue: Promise<void> = Promise.resolve();
  let started = false;

  const clearTimer = () => {
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
  };

  const scheduleFlush = () => {
    clearTimer();
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      void flush();
    }, debounceMs);
  };

  const handleInputOrChange = (event: Event) => {
    if (isExtensionFilling()) return;
    const control = resolveTrackedControl(event.target);
    if (!control) return;

    dirtyElements.add(control);
    if (event.type === 'change') {
      scheduleFlush();
    }
  };

  const handleFocusOut = (event: Event) => {
    if (isExtensionFilling()) return;
    const control = resolveTrackedControl(event.target);
    if (control?.getAttribute('contenteditable') === 'true' && dirtyElements.has(control)) {
      scheduleFlush();
    }
  };

  const handleSubmit = (event: Event) => {
    if (isExtensionFilling()) return;
    const active = resolveTrackedControl(doc.activeElement);
    if (active && (!(event.target instanceof HTMLFormElement) || event.target.contains(active))) {
      dirtyElements.add(active);
    }
    clearTimer();
    void flush();
  };

  const processDirtyElements = async (targets: HTMLElement[]) => {
    const fields = scanDocumentForms(doc);
    const matchedById = new Map<string, NormalizedField>();

    for (const target of targets) {
      if (!target.isConnected) continue;
      const field = findFieldForElement(fields, target);
      if (field && !matchedById.has(field.fieldId)) {
        matchedById.set(field.fieldId, field);
      }
    }

    const matchedFields = Array.from(matchedById.values());
    if (matchedFields.length === 0) return;

    const [profile, learnedQAs, settings] = await Promise.all([
      getCandidateProfile(),
      getLearnedQAs(),
      getAISettings(),
    ]);

    const mappings = mapAllFieldsDeterministically(
      matchedFields,
      profile,
      settings.autoFillHighConfidenceThreshold,
      learnedQAs,
    );

    const qaItems = mappings
      .filter((m) => LEARNABLE_PROFILE_KEYS.has(m.profileKey))
      .map((m) => {
        const field = matchedById.get(m.fieldId);
        if (!field || field.type === 'file') return null;
        const question = (
          field.label ||
          field.section ||
          field.placeholder ||
          field.name ||
          ''
        ).trim();
        const answer = field.currentValue.trim();
        if (!question || !answer) return null;
        return { question, answer };
      })
      .filter((item): item is { question: string; answer: string } => item !== null);

    if (qaItems.length > 0) {
      await saveMultipleLearnedQAs(qaItems);
    }
  };

  const flush = (): Promise<void> => {
    if (dirtyElements.size === 0) return saveQueue;
    const targets = Array.from(dirtyElements);
    dirtyElements.clear();

    saveQueue = saveQueue
      .then(() => processDirtyElements(targets))
      .catch(() => {
        // Ignore storage errors during passive page capture
      });

    return saveQueue;
  };

  const start = () => {
    if (started) return;
    started = true;
    doc.addEventListener('input', handleInputOrChange, true);
    doc.addEventListener('change', handleInputOrChange, true);
    doc.addEventListener('focusout', handleFocusOut, true);
    doc.addEventListener('submit', handleSubmit, true);
  };

  const stop = () => {
    if (!started) return;
    started = false;
    clearTimer();
    doc.removeEventListener('input', handleInputOrChange, true);
    doc.removeEventListener('change', handleInputOrChange, true);
    doc.removeEventListener('focusout', handleFocusOut, true);
    doc.removeEventListener('submit', handleSubmit, true);
    dirtyElements.clear();
  };

  return { start, stop, flush };
}
