import { FillFieldResult, FillInstruction, FillReport } from '../shared/types';
import { escapeCss } from '../utils/dom-utils';
import { getRegisteredElement, getRegisteredRadioGroup } from './dom-scanner';

const filledByExtensionIds = new Set<string>();

/**
 * Sets value using native prototype setter so React, Angular, and Vue detect the change.
 */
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

  // Reset React's internal _valueTracker if present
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

export function executeFillInstructions(instructions: FillInstruction[]): FillReport {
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

    // Never click submit buttons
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

    if (el instanceof HTMLInputElement && el.type.toLowerCase() === 'radio') {
      const radios = getRegisteredRadioGroup(instruction.fieldId) ?? [el];
      const existing = radios.find((r) => r.checked);
      if (existing && !instruction.overwriteExisting) {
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

    if (el instanceof HTMLInputElement && el.type.toLowerCase() === 'checkbox') {
      if (el.checked && !instruction.overwriteExisting) {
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
      if (el.value && !instruction.overwriteExisting) {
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

    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
      if (el.value.trim() && !instruction.overwriteExisting) {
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

      setNativeValue(el, instruction.value);
      dispatchControlEvents(el);
      const verified = el.value === instruction.value;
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

    // Custom dropdown fallback
    failedCount++;
    results.push({
      fieldId: instruction.fieldId,
      label,
      success: false,
      skipped: false,
      reason: 'Custom dropdown requires manual selection',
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
    } else if (
      el instanceof HTMLInputElement ||
      el instanceof HTMLTextAreaElement ||
      el instanceof HTMLSelectElement
    ) {
      setNativeValue(el, '');
      dispatchControlEvents(el);
      cleared++;
    }
  }
  filledByExtensionIds.clear();
  return cleared;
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
