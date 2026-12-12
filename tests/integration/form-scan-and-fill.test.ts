import { describe, it, expect, vi, beforeEach } from 'vitest';
import { EMPTY_PROFILE } from '../../src/shared/constants';
import { CandidateProfile } from '../../src/shared/types';
import { scanDocumentForms } from '../../src/content/dom-scanner';
import { mapAllFieldsDeterministically } from '../../src/content/field-mapper';
import { executeFillInstructions } from '../../src/content/form-filler';
import { FormMutationObserver } from '../../src/content/mutation-observer';
import {
  GREENHOUSE_FIXTURE_HTML,
  WORKDAY_MULTISTEP_FIXTURE_HTML,
} from '../fixtures/ats-fixtures';

const candidate: CandidateProfile = {
  ...EMPTY_PROFILE,
  fullName: 'Grace Hopper',
  firstName: 'Grace',
  lastName: 'Hopper',
  email: 'grace@navy.mil',
  phone: '555-0199',
  linkedinUrl: 'https://linkedin.com/in/gracehopper',
  currentCompany: 'US Navy',
  totalExperience: '10',
  workAuthorization: 'Yes',
  relocationPreference: 'Yes',
  remoteWorkPreference: 'true',
};

describe('Form Scan & Fill Integration', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('scans Greenhouse form, fills controls, preserves existing values, and never submits', () => {
    document.body.innerHTML = GREENHOUSE_FIXTURE_HTML;

    const form = document.getElementById('application_form') as HTMLFormElement;
    const submitSpy = vi.fn((e: Event) => e.preventDefault());
    form.addEventListener('submit', submitSpy);

    // Pre-fill phone manually to test preservation
    const phoneInput = document.getElementById('phone') as HTMLInputElement;
    phoneInput.value = '999-999-9999';

    const fields = scanDocumentForms(document);
    expect(fields.length).toBeGreaterThanOrEqual(6);

    const requiredFields = fields.filter((f) => f.required);
    expect(requiredFields.length).toBe(4);

    const customQuestion = fields.find((f) => f.id === 'why_us');
    expect(customQuestion?.isCustomQuestion).toBe(true);

    const mappings = mapAllFieldsDeterministically(fields, candidate);
    const instructions = mappings
      .filter((m) => m.accepted && m.suggestedValue)
      .map((m) => ({
        fieldId: m.fieldId,
        value: m.suggestedValue,
        overwriteExisting: false,
      }));

    const report = executeFillInstructions(instructions);
    expect(report.filledCount).toBeGreaterThanOrEqual(4);
    expect(report.skippedCount).toBe(1); // phone preserved
    expect(submitSpy).not.toHaveBeenCalled();

    expect((document.getElementById('first_name') as HTMLInputElement).value).toBe('Grace');
    expect((document.getElementById('last_name') as HTMLInputElement).value).toBe('Hopper');
    expect((document.getElementById('email') as HTMLInputElement).value).toBe('grace@navy.mil');
    expect(phoneInput.value).toBe('999-999-9999');
    expect((document.getElementById('work_auth') as HTMLSelectElement).value).toBe('yes');
  });

  it('handles Workday radio buttons, checkboxes, and dispatches React/Angular events', () => {
    document.body.innerHTML = WORKDAY_MULTISTEP_FIXTURE_HTML;

    const companyInput = document.getElementById('wd-company') as HTMLInputElement;
    const inputSpy = vi.fn();
    const changeSpy = vi.fn();
    const blurSpy = vi.fn();
    companyInput.addEventListener('input', inputSpy);
    companyInput.addEventListener('change', changeSpy);
    companyInput.addEventListener('blur', blurSpy);

    // Simulate React _valueTracker
    (companyInput as unknown as { _valueTracker: { setValue: (v: string) => void } })._valueTracker = {
      setValue: vi.fn(),
    };

    const fields = scanDocumentForms(document);
    const mappings = mapAllFieldsDeterministically(fields, candidate);

    // Also accept remote checkbox if mapped
    const instructions = mappings
      .filter((m) => m.suggestedValue)
      .map((m) => ({
        fieldId: m.fieldId,
        value: m.suggestedValue,
        overwriteExisting: false,
      }));

    const report = executeFillInstructions(instructions);
    expect(report.filledCount).toBeGreaterThanOrEqual(3);
    expect(companyInput.value).toBe('US Navy');
    expect(inputSpy).toHaveBeenCalled();
    expect(changeSpy).toHaveBeenCalled();
    expect(blurSpy).toHaveBeenCalled();

    const yesRadio = document.querySelector('input[name="relocate"][value="Yes"]') as HTMLInputElement;
    expect(yesRadio.checked).toBe(true);

    const remoteCheckbox = document.getElementById('remote_ok') as HTMLInputElement;
    expect(remoteCheckbox.checked).toBe(true);
  });

  it('detects dynamically added fields via MutationObserver', async () => {
    document.body.innerHTML = '<form id="dyn-form"></form>';
    const onChanged = vi.fn();
    const observer = new FormMutationObserver(onChanged, 30);
    observer.start(document.body);

    const newInput = document.createElement('input');
    newInput.type = 'text';
    newInput.name = 'github';
    document.getElementById('dyn-form')!.appendChild(newInput);

    await new Promise((r) => setTimeout(r, 80));
    observer.stop();

    expect(onChanged).toHaveBeenCalled();
    const fields = scanDocumentForms(document);
    expect(fields.some((f) => f.name === 'github')).toBe(true);
  });
});
