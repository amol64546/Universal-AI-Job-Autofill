import { FillFieldResult, FillInstruction, FillReport } from '../shared/types';
import { escapeCss } from '../utils/dom-utils';
import { getRegisteredElement, getRegisteredRadioGroup } from './dom-scanner';

const filledByExtensionIds = new Set<string>();
let extensionFilling = false;

export function isExtensionFilling(): boolean {
  return extensionFilling;
}

function setNativeValue(
  el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement,
  value: string,
): void {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : el instanceof HTMLSelectElement
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;

  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  if (descriptor?.set) {
    descriptor.set.call(el, value);
  } else {
    el.value = value;
  }

  const tracker = (el as unknown as { _valueTracker?: { setValue: (v: string) => void } })._valueTracker;
  if (tracker) {
    tracker.setValue('');
  }
}

function dispatchControlEvents(el: HTMLElement): void {
  el.dispatchEvent(new Event('focus', { bubbles: true }));
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  el.dispatchEvent(new Event('blur', { bubbles: true }));
}

function normalizeForMatch(v: string): string {
  return v.trim().toLowerCase();
}

function formatDateForInput(raw: string, inputType: 'date' | 'month'): string {
  const trimmed = raw.trim();
  const lower = trimmed.toLowerCase();

  let targetDate: Date | null = null;
  if (/^(immediate|immediately|now|asap|today)$/i.test(lower)) {
    targetDate = new Date();
  } else {
    const relMatch = lower.match(/(\d+)\s*(day|days|week|weeks|month|months)/);
    if (relMatch) {
      const amount = Number(relMatch[1]);
      const unit = relMatch[2];
      targetDate = new Date();
      if (unit.startsWith('day')) targetDate.setDate(targetDate.getDate() + amount);
      else if (unit.startsWith('week')) targetDate.setDate(targetDate.getDate() + amount * 7);
      else if (unit.startsWith('month')) targetDate.setMonth(targetDate.getMonth() + amount);
    } else if (/^\d{4}-\d{2}(-\d{2})?$/.test(trimmed)) {
      return inputType === 'month' ? trimmed.slice(0, 7) : trimmed.length === 7 ? `${trimmed}-01` : trimmed;
    } else {
      const parsed = new Date(trimmed);
      if (!Number.isNaN(parsed.getTime())) {
        targetDate = parsed;
      }
    }
  }

  if (!targetDate) return trimmed;
  const yyyy = targetDate.getFullYear();
  const mm = String(targetDate.getMonth() + 1).padStart(2, '0');
  const dd = String(targetDate.getDate()).padStart(2, '0');
  return inputType === 'month' ? `${yyyy}-${mm}` : `${yyyy}-${mm}-${dd}`;
}

function extractNumericValue(raw: string): string {
  const match = raw.match(/-?\d+(?:\.\d+)?/);
  return match ? match[0] : raw.trim();
}

function fillFileInput(
  input: HTMLInputElement,
  fileData: NonNullable<FillInstruction['fileData']>,
): { ok: boolean; finalValue: string; reason?: string } {
  try {
    const binary = atob(fileData.base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const file = new File([bytes], fileData.fileName, { type: fileData.mimeType });
    const dt = new DataTransfer();
    dt.items.add(file);
    input.files = dt.files;
    dispatchControlEvents(input);
    const attached = Boolean(input.files && input.files.length > 0);
    return {
      ok: attached,
      finalValue: attached ? input.files![0].name : '',
      reason: attached ? undefined : 'Browser blocked programmatic file attachment',
    };
  } catch (err) {
    return {
      ok: false,
      finalValue: '',
      reason: err instanceof Error ? err.message : 'Failed to attach resume file',
    };
  }
}

function fillSelectElement(select: HTMLSelectElement, targetValue: string): { ok: boolean; finalValue: string } {
  const normTarget = normalizeForMatch(targetValue);
  const options = Array.from(select.options);

  const match =
    options.find((o) => normalizeForMatch(o.value) === normTarget) ??
    options.find((o) => normalizeForMatch(o.textContent || '') === normTarget) ??
    options.find(
      (o) =>
        normTarget.length > 1 &&
        (normalizeForMatch(o.textContent || '').includes(normTarget) ||
          normTarget.includes(normalizeForMatch(o.textContent || ''))),
    );

  if (!match) {
    return { ok: false, finalValue: select.value };
  }

  setNativeValue(select, match.value);
  match.selected = true;
  dispatchControlEvents(select);
  return { ok: select.value === match.value, finalValue: select.value };
}

function fillRadioGroup(radios: HTMLInputElement[], targetValue: string): { ok: boolean; finalValue: string } {
  const normTarget = normalizeForMatch(targetValue);
  const match = radios.find((r) => {
    const valMatch = normalizeForMatch(r.value) === normTarget;
    const labelText =
      r.closest('label')?.textContent ||
      (r.id ? document.querySelector(`label[for="${escapeCss(r.id)}"]`)?.textContent : '') ||
      '';
    const labelMatch =
      normalizeForMatch(labelText) === normTarget ||
      (normTarget.length > 1 && normalizeForMatch(labelText).includes(normTarget));
    return valMatch || labelMatch;
  });

  if (!match) {
    const checked = radios.find((r) => r.checked);
    return { ok: false, finalValue: checked?.value ?? '' };
  }

  match.checked = true;
  match.click();
  dispatchControlEvents(match);
  return { ok: match.checked, finalValue: match.value };
}

function fillAriaRadioGroup(groupEl: HTMLElement, targetValue: string): { ok: boolean; finalValue: string } {
  const normTarget = normalizeForMatch(targetValue);
  const options = Array.from(groupEl.querySelectorAll<HTMLElement>('[role="radio"]'));
  const match = options.find((opt) => {
    const text = normalizeForMatch(opt.textContent || opt.getAttribute('aria-label') || '');
    const val = normalizeForMatch(opt.getAttribute('data-value') || '');
    return val === normTarget || text === normTarget || (normTarget.length > 1 && text.includes(normTarget));
  });
  if (!match) {
    return { ok: false, finalValue: '' };
  }
  match.click();
  dispatchControlEvents(match);
  return { ok: true, finalValue: targetValue };
}

function fillCheckbox(checkbox: HTMLInputElement, targetValue: string): { ok: boolean; finalValue: string } {
  const norm = normalizeForMatch(targetValue);
  const shouldCheck = ['true', 'yes', '1', 'checked', 'on', 'agree', 'remote'].includes(norm);
  if (checkbox.checked !== shouldCheck) {
    checkbox.click();
    if (checkbox.checked !== shouldCheck) {
      checkbox.checked = shouldCheck;
    }
    dispatchControlEvents(checkbox);
  }
  return { ok: checkbox.checked === shouldCheck, finalValue: String(checkbox.checked) };
}

async function fillCustomDropdown(
  trigger: HTMLElement,
  targetValue: string,
): Promise<{ ok: boolean; finalValue: string; reason?: string }> {
  const normTarget = normalizeForMatch(targetValue);
  trigger.focus();
  trigger.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  trigger.click();

  if (trigger instanceof HTMLInputElement) {
    setNativeValue(trigger, targetValue);
    trigger.dispatchEvent(new Event('input', { bubbles: true }));
  }

  await new Promise((r) => setTimeout(r, 80));

  const optionCandidates = Array.from(
    document.querySelectorAll<HTMLElement>(
      '[role="listbox"] [role="option"], [role="option"], [class*="option" i], li[data-value]',
    ),
  );

  const match =
    optionCandidates.find((o) => normalizeForMatch(o.textContent || '') === normTarget) ??
    optionCandidates.find(
      (o) => normTarget.length > 1 && normalizeForMatch(o.textContent || '').includes(normTarget),
    );

  if (!match) {
    return {
      ok: false,
      finalValue: '',
      reason: `Custom dropdown option "${targetValue}" not found`,
    };
  }

  match.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  match.click();
  return { ok: true, finalValue: (match.textContent || targetValue).trim() };
}

export async function executeFillInstructions(instructions: FillInstruction[]): Promise<FillReport> {
  extensionFilling = true;
  try {
    return await runFillInstructions(instructions);
  } finally {
    extensionFilling = false;
  }
}

async function runFillInstructions(instructions: FillInstruction[]): Promise<FillReport> {
  const results: FillFieldResult[] = [];
  let filledCount = 0;
  let skippedCount = 0;
  let failedCount = 0;

  for (const instruction of instructions) {
    const el = getRegisteredElement(instruction.fieldId);
    if (!el || !el.isConnected) {
      failedCount++;
      results.push({
        fieldId: instruction.fieldId,
        label: instruction.fieldId,
        success: false,
        skipped: false,
        reason: 'Element not found or detached from DOM',
      });
      continue;
    }

    const label = el.getAttribute('aria-label') || el.getAttribute('name') || el.id || instruction.fieldId;
    const allowOverwrite = instruction.overwriteExisting || filledByExtensionIds.has(instruction.fieldId);

    if (el instanceof HTMLInputElement && ['submit', 'button', 'reset'].includes(el.type.toLowerCase())) {
      skippedCount++;
      results.push({
        fieldId: instruction.fieldId,
        label,
        success: false,
        skipped: true,
        reason: 'Refused to interact with submit/button control',
      });
      continue;
    }

    if (el instanceof HTMLInputElement && el.type.toLowerCase() === 'file') {
      if (!instruction.fileData) {
        skippedCount++;
        results.push({
          fieldId: instruction.fieldId,
          label,
          success: false,
          skipped: true,
          reason: 'No binary resume file attached',
        });
        continue;
      }
      if (el.files && el.files.length > 0 && !allowOverwrite) {
        skippedCount++;
        results.push({
          fieldId: instruction.fieldId,
          label,
          success: true,
          skipped: true,
          reason: 'Preserved existing uploaded file',
          finalValue: el.files[0].name,
        });
        continue;
      }
      const res = fillFileInput(el, instruction.fileData);
      if (res.ok) {
        filledCount++;
        filledByExtensionIds.add(instruction.fieldId);
      } else {
        failedCount++;
      }
      results.push({
        fieldId: instruction.fieldId,
        label,
        success: res.ok,
        skipped: false,
        finalValue: res.finalValue,
        reason: res.reason,
      });
      continue;
    }

    if (el instanceof HTMLInputElement && el.type.toLowerCase() === 'radio') {
      const radios = getRegisteredRadioGroup(instruction.fieldId) ?? [el];
      const existing = radios.find((r) => r.checked);
      if (existing && !allowOverwrite) {
        skippedCount++;
        results.push({
          fieldId: instruction.fieldId,
          label,
          success: true,
          skipped: true,
          reason: 'Preserved existing selection',
          finalValue: existing.value,
        });
        continue;
      }
      const res = fillRadioGroup(radios, instruction.value);
      if (res.ok) {
        filledCount++;
        filledByExtensionIds.add(instruction.fieldId);
      } else {
        failedCount++;
      }
      results.push({
        fieldId: instruction.fieldId,
        label,
        success: res.ok,
        skipped: false,
        finalValue: res.finalValue,
        reason: res.ok ? undefined : `No matching radio option for "${instruction.value}"`,
      });
      continue;
    }

    if (el.getAttribute('role') === 'radiogroup') {
      const res = fillAriaRadioGroup(el, instruction.value);
      if (res.ok) {
        filledCount++;
        filledByExtensionIds.add(instruction.fieldId);
      } else {
        failedCount++;
      }
      results.push({
        fieldId: instruction.fieldId,
        label,
        success: res.ok,
        skipped: false,
        finalValue: res.finalValue,
        reason: res.ok ? undefined : `No matching radio option for "${instruction.value}"`,
      });
      continue;
    }

    if (el instanceof HTMLInputElement && el.type.toLowerCase() === 'checkbox') {
      if (el.checked && !allowOverwrite) {
        skippedCount++;
        results.push({
          fieldId: instruction.fieldId,
          label,
          success: true,
          skipped: true,
          reason: 'Preserved existing checkbox state',
          finalValue: String(el.checked),
        });
        continue;
      }
      const res = fillCheckbox(el, instruction.value);
      if (res.ok) {
        filledCount++;
        filledByExtensionIds.add(instruction.fieldId);
      } else {
        failedCount++;
      }
      results.push({
        fieldId: instruction.fieldId,
        label,
        success: res.ok,
        skipped: false,
        finalValue: res.finalValue,
      });
      continue;
    }

    if (el instanceof HTMLSelectElement) {
      if (el.value && !allowOverwrite) {
        skippedCount++;
        results.push({
          fieldId: instruction.fieldId,
          label,
          success: true,
          skipped: true,
          reason: 'Preserved existing dropdown selection',
          finalValue: el.value,
        });
        continue;
      }
      const res = fillSelectElement(el, instruction.value);
      if (res.ok) {
        filledCount++;
        filledByExtensionIds.add(instruction.fieldId);
      } else {
        failedCount++;
      }
      results.push({
        fieldId: instruction.fieldId,
        label,
        success: res.ok,
        skipped: false,
        finalValue: res.finalValue,
        reason: res.ok ? undefined : `Option "${instruction.value}" not found in select`,
      });
      continue;
    }

    if (el.getAttribute('role') === 'combobox' || el.getAttribute('aria-haspopup') === 'listbox') {
      const res = await fillCustomDropdown(el, instruction.value);
      if (res.ok) {
        filledCount++;
        filledByExtensionIds.add(instruction.fieldId);
      } else {
        failedCount++;
      }
      results.push({
        fieldId: instruction.fieldId,
        label,
        success: res.ok,
        skipped: false,
        finalValue: res.finalValue,
        reason: res.reason,
      });
      continue;
    }

    if (el.getAttribute('contenteditable') === 'true') {
      if (el.textContent?.trim() && !allowOverwrite) {
        skippedCount++;
        results.push({
          fieldId: instruction.fieldId,
          label,
          success: true,
          skipped: true,
          reason: 'Preserved existing content',
          finalValue: el.textContent,
        });
        continue;
      }
      el.textContent = instruction.value;
      dispatchControlEvents(el);
      filledCount++;
      filledByExtensionIds.add(instruction.fieldId);
      results.push({
        fieldId: instruction.fieldId,
        label,
        success: true,
        skipped: false,
        finalValue: el.textContent,
      });
      continue;
    }

    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
      if (el.value.trim() && !allowOverwrite) {
        skippedCount++;
        results.push({
          fieldId: instruction.fieldId,
          label,
          success: true,
          skipped: true,
          reason: 'Preserved existing user-entered value',
          finalValue: el.value,
        });
        continue;
      }

      let valueToSet = instruction.value;
      if (el instanceof HTMLInputElement) {
        const t = el.type.toLowerCase();
        if (t === 'date' || t === 'month') {
          valueToSet = formatDateForInput(valueToSet, t);
        } else if (t === 'number') {
          valueToSet = extractNumericValue(valueToSet);
        }
      }

      setNativeValue(el, valueToSet);
      dispatchControlEvents(el);
      const verified = el.value === valueToSet;
      if (verified) {
        filledCount++;
        filledByExtensionIds.add(instruction.fieldId);
      } else {
        failedCount++;
      }
      results.push({
        fieldId: instruction.fieldId,
        label,
        success: verified,
        skipped: false,
        finalValue: el.value,
        reason: verified ? undefined : 'Value verification failed after input dispatch',
      });
      continue;
    }

    failedCount++;
    results.push({
      fieldId: instruction.fieldId,
      label,
      success: false,
      skipped: false,
      reason: 'Unsupported control type',
    });
  }

  return {
    totalAttempted: instructions.length,
    filledCount,
    skippedCount,
    failedCount,
    results,
  };
}

export function clearExtensionFilledFields(): number {
  extensionFilling = true;
  try {
    let cleared = 0;
  for (const fieldId of filledByExtensionIds) {
    const el = getRegisteredElement(fieldId);
    if (!el || !el.isConnected) continue;

    if (el instanceof HTMLInputElement && el.type.toLowerCase() === 'radio') {
      const radios = getRegisteredRadioGroup(fieldId) ?? [el];
      for (const r of radios) {
        r.checked = false;
        dispatchControlEvents(r);
      }
      cleared++;
    } else if (el instanceof HTMLInputElement && el.type.toLowerCase() === 'checkbox') {
      el.checked = false;
      dispatchControlEvents(el);
      cleared++;
    } else if (el instanceof HTMLInputElement && el.type.toLowerCase() === 'file') {
      el.value = '';
      dispatchControlEvents(el);
      cleared++;
    } else if (
      el instanceof HTMLInputElement ||
      el instanceof HTMLTextAreaElement ||
      el instanceof HTMLSelectElement
    ) {
      setNativeValue(el, '');
      dispatchControlEvents(el);
      cleared++;
    } else if (el.getAttribute('contenteditable') === 'true') {
      el.textContent = '';
      dispatchControlEvents(el);
      cleared++;
    }
  }
    filledByExtensionIds.clear();
    return cleared;
  } finally {
    extensionFilling = false;
  }
}

export function highlightFieldOnPage(fieldId: string): boolean {
  const el = getRegisteredElement(fieldId);
  if (!el || !el.isConnected) return false;
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  const prevOutline = el.style.outline;
  el.style.outline = '3px solid #4f46e5';
  window.setTimeout(() => {
    el.style.outline = prevOutline;
  }, 1800);
  return true;
}
