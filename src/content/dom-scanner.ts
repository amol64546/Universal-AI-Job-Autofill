import { FieldOption, NormalizedField, NormalizedFieldType } from '../shared/types';
import {
  cleanText,
  collectAccessibleRoots,
  escapeCss,
  extractSelectOptions,
  extractSurroundingText,
  isElementVisible,
  resolveFieldLabel,
  resolveFieldSection,
  SearchRoot,
} from '../utils/dom-utils';

const elementRegistry = new Map<string, HTMLElement>();
const radioGroupRegistry = new Map<string, HTMLInputElement[]>();

export function getRegisteredElement(fieldId: string): HTMLElement | undefined {
  return elementRegistry.get(fieldId);
}

export function getRegisteredRadioGroup(fieldId: string): HTMLInputElement[] | undefined {
  return radioGroupRegistry.get(fieldId);
}

export function clearScannerRegistry(): void {
  elementRegistry.clear();
  radioGroupRegistry.clear();
}

function isCustomQuestionField(
  type: NormalizedFieldType,
  label: string,
  surroundingText: string,
): boolean {
  if (type === 'textarea') return true;
  if (type !== 'text' && type !== 'number') return false;
  const text = `${label} ${surroundingText}`.toLowerCase();
  if (text.length > 55 && (text.includes('?') || /\b(why|describe|explain|tell us|how|what makes)\b/i.test(text))) {
    return true;
  }
  return /\b(why do you want|why are you interested|describe your experience|explain your experience|challenging technical problem|what makes you|cover letter|how many years of)\b/i.test(
    text,
  );
}

function mapInputType(input: HTMLInputElement): NormalizedFieldType {
  const t = (input.type || 'text').toLowerCase();
  if (t === 'email') return 'email';
  if (t === 'tel') return 'tel';
  if (t === 'url') return 'url';
  if (t === 'number') return 'number';
  if (t === 'date' || t === 'month') return 'date';
  if (t === 'radio') return 'radio';
  if (t === 'checkbox') return 'checkbox';
  if (t === 'file') return 'file';
  if (input.getAttribute('role') === 'combobox' || input.getAttribute('aria-autocomplete')) {
    return 'autocomplete';
  }
  return 'text';
}

function shouldSkipInput(input: HTMLInputElement): boolean {
  const t = (input.type || 'text').toLowerCase();
  return ['hidden', 'submit', 'button', 'reset', 'image', 'password'].includes(t);
}

function makeFieldId(prefix: string, index: number, el: HTMLElement): string {
  const existing = el.getAttribute('data-ujaf-id');
  if (existing) return existing;
  const base = el.id || el.getAttribute('name') || `${prefix}-${index}`;
  const sanitized = base.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40);
  const id = `ujaf-${sanitized}-${index}`;
  el.setAttribute('data-ujaf-id', id);
  return id;
}

export function scanDocumentForms(rootDoc: Document = document): NormalizedField[] {
  clearScannerRegistry();
  const roots = collectAccessibleRoots(rootDoc);
  const fields: NormalizedField[] = [];
  const seenElements = new Set<HTMLElement>();
  const processedRadioNames = new Set<string>();
  let counter = 0;

  for (const root of roots) {
    const controls = root.querySelectorAll<HTMLElement>(
      'input, textarea, select, [role="combobox"], [aria-haspopup="listbox"], [role="radiogroup"], [contenteditable="true"]',
    );

    for (const el of Array.from(controls)) {
      if (seenElements.has(el)) continue;

      if (el instanceof HTMLInputElement) {
        if (shouldSkipInput(el)) continue;

        if (el.type.toLowerCase() === 'radio') {
          const groupName = el.name || `unnamed-radio-${counter}`;
          const groupKey = `${roots.indexOf(root)}:${groupName}`;
          if (processedRadioNames.has(groupKey)) continue;
          processedRadioNames.add(groupKey);

          const groupInputs = Array.from(
            root.querySelectorAll<HTMLInputElement>(`input[type="radio"][name="${escapeCss(el.name)}"]`),
          );
          const radios = groupInputs.length > 0 ? groupInputs : [el];
          radios.forEach((r) => seenElements.add(r));

          const fieldId = makeFieldId('radio', counter++, el);
          elementRegistry.set(fieldId, el);
          radioGroupRegistry.set(fieldId, radios);

          const options: FieldOption[] = radios.map((r) => ({
            value: r.value,
            label: resolveFieldLabel(r, root) || r.value,
          }));

          const checked = radios.find((r) => r.checked);
          const groupLabel = resolveRadioGroupLabel(el, root);
          const surroundingText = extractSurroundingText(el);

          fields.push({
            fieldId,
            type: 'radio',
            label: groupLabel,
            placeholder: '',
            name: el.name || '',
            id: el.id || '',
            required: radios.some((r) => r.required || r.getAttribute('aria-required') === 'true'),
            currentValue: checked ? checked.value : '',
            options,
            visible: radios.some((r) => isElementVisible(r)),
            disabled: radios.every((r) => r.disabled),
            section: resolveFieldSection(el),
            surroundingText,
            isCustomQuestion: isCustomQuestionField('radio', groupLabel, surroundingText),
          });
          continue;
        }

        seenElements.add(el);
        const type = mapInputType(el);
        const fieldId = makeFieldId(type, counter++, el);
        elementRegistry.set(fieldId, el);

        let label = resolveFieldLabel(el, root);
        const section = resolveFieldSection(el);
        if (type === 'checkbox') {
          const groupQuestion = resolveCheckboxQuestion(el, root);
          if (groupQuestion && groupQuestion !== label) {
            label = label ? `${groupQuestion}: ${label}` : groupQuestion;
          }
        }
        const surroundingText = extractSurroundingText(el);
        const currentValue =
          type === 'checkbox' ? (el.checked ? 'true' : '') : el.value ?? '';

        fields.push({
          fieldId,
          type,
          label,
          placeholder: el.placeholder || '',
          name: el.name || '',
          id: el.id || '',
          required: el.required || el.getAttribute('aria-required') === 'true',
          currentValue,
          options: [],
          visible: type === 'file' ? true : isElementVisible(el),
          disabled: el.disabled || el.readOnly,
          section,
          surroundingText,
          isCustomQuestion: isCustomQuestionField(type, label, surroundingText),
        });
        continue;
      }

      if (el instanceof HTMLTextAreaElement) {
        seenElements.add(el);
        const fieldId = makeFieldId('textarea', counter++, el);
        elementRegistry.set(fieldId, el);
        const label = resolveFieldLabel(el, root);
        const surroundingText = extractSurroundingText(el);

        fields.push({
          fieldId,
          type: 'textarea',
          label,
          placeholder: el.placeholder || '',
          name: el.name || '',
          id: el.id || '',
          required: el.required || el.getAttribute('aria-required') === 'true',
          currentValue: el.value ?? '',
          options: [],
          visible: isElementVisible(el),
          disabled: el.disabled || el.readOnly,
          section: resolveFieldSection(el),
          surroundingText,
          isCustomQuestion: isCustomQuestionField('textarea', label, surroundingText),
        });
        continue;
      }

      if (el instanceof HTMLSelectElement) {
        seenElements.add(el);
        const fieldId = makeFieldId('select', counter++, el);
        elementRegistry.set(fieldId, el);
        const label = resolveFieldLabel(el, root);
        const surroundingText = extractSurroundingText(el);

        fields.push({
          fieldId,
          type: 'select',
          label,
          placeholder: '',
          name: el.name || '',
          id: el.id || '',
          required: el.required || el.getAttribute('aria-required') === 'true',
          currentValue: el.value ?? '',
          options: extractSelectOptions(el),
          visible: isElementVisible(el),
          disabled: el.disabled,
          section: resolveFieldSection(el),
          surroundingText,
          isCustomQuestion: isCustomQuestionField('select', label, surroundingText),
        });
        continue;
      }

      // Custom ARIA radiogroup (e.g., div[role="radiogroup"] with [role="radio"])
      if (el.getAttribute('role') === 'radiogroup' && !el.querySelector('input[type="radio"]')) {
        const ariaRadios = Array.from(el.querySelectorAll<HTMLElement>('[role="radio"]'));
        if (ariaRadios.length > 0) {
          seenElements.add(el);
          ariaRadios.forEach((r) => seenElements.add(r));
          const fieldId = makeFieldId('aria-radio', counter++, el);
          elementRegistry.set(fieldId, el);
          const label = resolveFieldLabel(el, root);
          const surroundingText = extractSurroundingText(el);
          const options: FieldOption[] = ariaRadios.map((r) => ({
            value: r.getAttribute('data-value') || cleanText(r.textContent),
            label: cleanText(r.textContent) || r.getAttribute('aria-label') || '',
          }));
          const checked = ariaRadios.find((r) => r.getAttribute('aria-checked') === 'true');
          fields.push({
            fieldId,
            type: 'radio',
            label,
            placeholder: '',
            name: el.getAttribute('name') || '',
            id: el.id || '',
            required: el.getAttribute('aria-required') === 'true',
            currentValue: checked ? cleanText(checked.textContent) : '',
            options,
            visible: isElementVisible(el),
            disabled: el.getAttribute('aria-disabled') === 'true',
            section: resolveFieldSection(el),
            surroundingText,
            isCustomQuestion: isCustomQuestionField('radio', label, surroundingText),
          });
          continue;
        }
      }

      // ContentEditable rich-text input
      if (el.getAttribute('contenteditable') === 'true') {
        seenElements.add(el);
        const fieldId = makeFieldId('textarea', counter++, el);
        elementRegistry.set(fieldId, el);
        const label = resolveFieldLabel(el, root);
        const surroundingText = extractSurroundingText(el);
        fields.push({
          fieldId,
          type: 'textarea',
          label,
          placeholder: el.getAttribute('aria-placeholder') || '',
          name: '',
          id: el.id || '',
          required: el.getAttribute('aria-required') === 'true',
          currentValue: cleanText(el.textContent),
          options: [],
          visible: isElementVisible(el),
          disabled: false,
          section: resolveFieldSection(el),
          surroundingText,
          isCustomQuestion: true,
        });
        continue;
      }

      // Custom ARIA combobox / dropdown (non-native input/select)
      if (el.getAttribute('role') === 'combobox' || el.getAttribute('aria-haspopup') === 'listbox') {
        seenElements.add(el);
        const fieldId = makeFieldId('custom-dropdown', counter++, el);
        elementRegistry.set(fieldId, el);
        const label = resolveFieldLabel(el, root);
        const surroundingText = extractSurroundingText(el);

        fields.push({
          fieldId,
          type: 'custom-dropdown',
          label,
          placeholder: el.getAttribute('placeholder') || '',
          name: el.getAttribute('name') || '',
          id: el.id || '',
          required: el.getAttribute('aria-required') === 'true',
          currentValue: cleanText(el.textContent),
          options: [],
          visible: isElementVisible(el),
          disabled: el.getAttribute('aria-disabled') === 'true',
          section: resolveFieldSection(el),
          surroundingText,
          isCustomQuestion: isCustomQuestionField('custom-dropdown', label, surroundingText),
        });
      }
    }
  }

  return fields.filter((f) => f.visible || f.required);
}

function resolveGroupQuestionFromContainer(
  container: Element,
  inputSelector: string,
  root: SearchRoot,
): string {
  const ariaLabel = container.getAttribute('aria-label');
  if (ariaLabel?.trim()) return cleanText(ariaLabel);

  const labelledBy = container.getAttribute('aria-labelledby');
  if (labelledBy) {
    const parts = labelledBy
      .split(/\s+/)
      .map((id) => root.getElementById?.(id)?.textContent || document.getElementById(id)?.textContent)
      .filter(Boolean) as string[];
    if (parts.length > 0) return cleanText(parts.join(' '));
  }

  const headerSelectors = [
    'legend',
    '[id*="question-label" i]',
    '[class*="Questions-item-label" i]',
    '.field-label',
    '.label',
    'h1', 'h2', 'h3', 'h4',
    'p',
    'label',
    'span',
  ];

  for (const sel of headerSelectors) {
    const candidates = Array.from(container.querySelectorAll(sel));
    for (const cand of candidates) {
      if (cand.querySelector(inputSelector) || cand.closest('label')?.querySelector(inputSelector)) {
        continue;
      }
      const txt = cleanText(cand.textContent);
      if (txt) return txt;
    }
  }
  return '';
}

function resolveCheckboxQuestion(checkbox: HTMLInputElement, root: SearchRoot): string {
  const container = checkbox.closest(
    'fieldset, [role="group"], .ia-Questions-item, [class*="Question" i], [data-automation-id], .field, .form-group, .application-question',
  );
  if (!container) return '';
  return resolveGroupQuestionFromContainer(container, 'input[type="checkbox"]', root);
}

function resolveRadioGroupLabel(firstRadio: HTMLInputElement, root: SearchRoot): string {
  const fieldset = firstRadio.closest('fieldset');
  if (fieldset) {
    const q = resolveGroupQuestionFromContainer(fieldset, 'input[type="radio"]', root);
    if (q) return q;
  }
  const group = firstRadio.closest(
    '[role="radiogroup"], .ia-Questions-item, [class*="Question" i], [data-automation-id], .field, .form-group, .application-question, .question',
  );
  if (group) {
    const q = resolveGroupQuestionFromContainer(group, 'input[type="radio"]', root);
    if (q) return q;
  }
  return resolveFieldLabel(firstRadio, root);
}
