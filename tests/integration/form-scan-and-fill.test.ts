import { describe, it, expect, vi, beforeEach } from 'vitest';
import { EMPTY_PROFILE } from '../../src/shared/constants';
import { CandidateProfile } from '../../src/shared/types';
import { scanDocumentForms } from '../../src/content/dom-scanner';
import { mapAllFieldsDeterministically } from '../../src/content/field-mapper';
import { clearExtensionFilledFields, executeFillInstructions } from '../../src/content/form-filler';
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

  it('scans Greenhouse form, fills controls, preserves existing values, and never submits', async () => {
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

    const report = await executeFillInstructions(instructions);
    expect(report.filledCount).toBeGreaterThanOrEqual(4);
    expect(report.skippedCount).toBe(1); // phone preserved
    expect(submitSpy).not.toHaveBeenCalled();

    expect((document.getElementById('first_name') as HTMLInputElement).value).toBe('Grace');
    expect((document.getElementById('last_name') as HTMLInputElement).value).toBe('Hopper');
    expect((document.getElementById('email') as HTMLInputElement).value).toBe('grace@navy.mil');
    expect(phoneInput.value).toBe('999-999-9999');
    expect((document.getElementById('work_auth') as HTMLSelectElement).value).toBe('yes');
  });

  it('handles Workday radio buttons, checkboxes, and dispatches React/Angular events', async () => {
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

    const report = await executeFillInstructions(instructions);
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

  it('handles file upload, date fields, number extraction, ARIA radiogroup, and custom dropdown', async () => {
    if (typeof DataTransfer === 'undefined') {
      class MockDataTransfer {
        private list: File[] = [];
        items = { add: (f: File) => this.list.push(f) };
        get files(): FileList {
          const arr = this.list;
          return Object.assign(arr, {
            item: (i: number) => arr[i] ?? null,
          }) as unknown as FileList;
        }
      }
      vi.stubGlobal('DataTransfer', MockDataTransfer);
    }

    document.body.innerHTML = `
      <form>
        <label for="resume_upload">Resume / CV</label>
        <input id="resume_upload" type="file" />

        <label for="start_date">Earliest Start Date</label>
        <input id="start_date" type="date" />

        <label for="exp_num">Years of Experience</label>
        <input id="exp_num" type="number" />

        <div role="radiogroup" aria-label="Work Mode">
          <div role="radio" aria-checked="false" data-value="Remote">Remote</div>
          <div role="radio" aria-checked="false" data-value="Onsite">Onsite</div>
        </div>

        <label id="country_lbl">Country</label>
        <button id="country_dd" type="button" role="combobox" aria-labelledby="country_lbl">Select</button>
      </form>
    `;

    // Simulate portal rendering listbox when combobox is clicked
    const dd = document.getElementById('country_dd')!;
    const fileEl = document.getElementById('resume_upload') as HTMLInputElement & { _files?: FileList };
    Object.defineProperty(fileEl, 'files', {
      set(v: FileList) {
        this._files = v;
      },
      get() {
        return this._files;
      },
      configurable: true,
    });
    const selectedOptionSpy = vi.fn();
    dd.addEventListener('click', () => {
      const lb = document.createElement('div');
      lb.setAttribute('role', 'listbox');
      const opt = document.createElement('div');
      opt.setAttribute('role', 'option');
      opt.textContent = 'Canada';
      opt.addEventListener('click', selectedOptionSpy);
      lb.appendChild(opt);
      document.body.appendChild(lb);
    });

    const radioRemote = document.querySelector('[role="radio"][data-value="Remote"]')!;
    const radioSpy = vi.fn();
    radioRemote.addEventListener('click', radioSpy);

    const activeResume = {
      id: 'r1',
      name: 'Resume',
      category: 'General',
      fileName: 'grace-resume.pdf',
      fileType: 'pdf' as const,
      mimeType: 'application/pdf',
      fileBase64: btoa('%PDF-1.4 test'),
      rawText: 'Grace Hopper',
      extractedProfile: {},
      createdAt: '',
      updatedAt: '',
    };

    const profileWithDates = {
      ...candidate,
      availabilityToJoin: '2027-02-01',
      totalExperience: '10 years',
      currentCountry: 'Canada',
    };

    const fields = scanDocumentForms(document);
    const mappings = mapAllFieldsDeterministically(fields, profileWithDates, 0.85, [], activeResume);

    const fileMapping = mappings.find((m) => m.profileKey === 'RESUME_FILE');
    expect(fileMapping?.accepted).toBe(true);

    const radioField = fields.find((f) => f.label === 'Work Mode')!;
    const instructions = mappings
      .filter((m) => m.accepted && m.suggestedValue)
      .map((m) => ({
        fieldId: m.fieldId,
        value: m.suggestedValue,
        overwriteExisting: false,
        ...(m.profileKey === 'RESUME_FILE'
          ? {
              fileData: {
                fileName: activeResume.fileName,
                mimeType: activeResume.mimeType,
                base64: activeResume.fileBase64,
              },
            }
          : {}),
      }));

    instructions.push({
      fieldId: radioField.fieldId,
      value: 'Remote',
      overwriteExisting: false,
    });

    const report = await executeFillInstructions(instructions);
    expect(report.filledCount).toBe(5);

    const fileInput = document.getElementById('resume_upload') as HTMLInputElement;
    expect(fileInput.files?.[0]?.name).toBe('grace-resume.pdf');
    expect((document.getElementById('start_date') as HTMLInputElement).value).toBe('2027-02-01');
    expect((document.getElementById('exp_num') as HTMLInputElement).value).toBe('10');
    expect(radioSpy).toHaveBeenCalled();
    expect(selectedOptionSpy).toHaveBeenCalled();
  });

  it('extracts group questions for radio/checkbox and allows changing radio selection after fill', async () => {
    document.body.innerHTML = `
      <form>
        <div class="ia-Questions-item">
          <div class="ia-Questions-item-label">Do you have a valid driver's license?</div>
          <label><input type="radio" name="license" value="Yes" /> Yes</label>
          <label><input type="radio" name="license" value="No" /> No</label>
        </div>
        <div class="ia-Questions-item">
          <div class="ia-Questions-item-label">Which shifts can you work?</div>
          <label><input type="checkbox" name="shift_night" /> Night shift</label>
        </div>
      </form>
    `;

    const fields = scanDocumentForms(document);
    const radioField = fields.find((f) => f.type === 'radio')!;
    const checkboxField = fields.find((f) => f.type === 'checkbox')!;

    expect(radioField.label).toBe("Do you have a valid driver's license?");
    expect(checkboxField.label).toBe('Which shifts can you work?: Night shift');

    // First fill: select Yes
    await executeFillInstructions([
      { fieldId: radioField.fieldId, value: 'Yes', overwriteExisting: false },
    ]);
    expect(
      (document.querySelector('input[name="license"][value="Yes"]') as HTMLInputElement).checked,
    ).toBe(true);

    // Second fill: change selection to No (even with overwriteExisting: false because extension filled it)
    const report2 = await executeFillInstructions([
      { fieldId: radioField.fieldId, value: 'No', overwriteExisting: false },
    ]);
    expect(report2.filledCount).toBe(1);
    expect(
      (document.querySelector('input[name="license"][value="No"]') as HTMLInputElement).checked,
    ).toBe(true);
  });
});

it('restores prior values but preserves manual corrections across refill and clear', async () => {
  document.body.innerHTML = '<input id="a" value="original"><input id="b">';
  const fields = scanDocumentForms(document);
  const inputs = document.querySelectorAll('input');
  const fill = (overwriteExisting: boolean) => executeFillInstructions(
    fields.map(({ fieldId }) => ({ fieldId, value: 'Ada', overwriteExisting })),
  );
  expect((await fill(true)).filledCount).toBe(2);
  inputs[1].value = 'Correction';
  await fill(false);
  expect(clearExtensionFilledFields()).toBe(1);
  expect(inputs[0].value).toBe('original');
  expect(inputs[1].value).toBe('Correction');
  await fill(true);
  inputs[0].value = 'Changed';
  clearExtensionFilledFields();
  expect(inputs[0].value).toBe('Changed');
});
