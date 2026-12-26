// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createPageQALearner } from '../../src/content/page-qa-learner';
import { scanDocumentForms } from '../../src/content/dom-scanner';
import { executeFillInstructions } from '../../src/content/form-filler';
import { clearLearnedQAs, getLearnedQAs } from '../../src/storage/qa-memory-storage';

function makeVisible(el: HTMLElement) {
  Object.defineProperty(el, 'getBoundingClientRect', {
    value: () => ({ width: 200, height: 32, top: 10, left: 10, right: 210, bottom: 42 }),
    configurable: true,
  });
}

describe('Page Q&A Learner', () => {
  let learner: ReturnType<typeof createPageQALearner>;

  beforeEach(async () => {
    await clearLearnedQAs();
    document.body.innerHTML = '';
    learner = createPageQALearner(document, { debounceMs: 10, acceptEvent: () => true });

  });

  it('ignores scripted changes by default and drops pending edits on opt-out', async () => {
    document.body.innerHTML = '<label>Private notes<textarea></textarea></label>';
    const input = document.querySelector('textarea')!;
    makeVisible(input);
    const normal = createPageQALearner(document);
    normal.start();
    input.value = 'private';
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await normal.flush();
    normal.stop();
    learner.start();
    input.dispatchEvent(new Event('change', { bubbles: true }));
    learner.stop();
    await learner.flush();
    expect(await getLearnedQAs()).toHaveLength(0);
  });

  afterEach(() => {
    learner.stop();
  });

  it('saves unknown and custom fields changed on the page, but skips standard profile fields', async () => {
    document.body.innerHTML = `
      <form>
        <div class="field">
          <label for="fname">First Name</label>
          <input id="fname" name="first_name" type="text" />
        </div>
        <div class="field">
          <label for="shirt">Preferred T-Shirt Size</label>
          <input id="shirt" name="tshirt_size" type="text" />
        </div>
        <div class="field">
          <label for="why">Why do you want to work here?</label>
          <textarea id="why" name="why_company"></textarea>
        </div>
      </form>
    `;
    learner.start();

    const fname = document.getElementById('fname') as HTMLInputElement;
    const shirt = document.getElementById('shirt') as HTMLInputElement;
    const why = document.getElementById('why') as HTMLTextAreaElement;
    [fname, shirt, why].forEach(makeVisible);

    fname.value = 'Ada';
    fname.dispatchEvent(new Event('change', { bubbles: true }));

    shirt.value = 'Medium';
    shirt.dispatchEvent(new Event('change', { bubbles: true }));

    why.value = 'I love building developer tools.';
    why.dispatchEvent(new Event('change', { bubbles: true }));

    await new Promise((r) => setTimeout(r, 40));
    await learner.flush();

    const qas = await getLearnedQAs();
    const questions = qas.map((q) => q.question);

    expect(questions).not.toContain('First Name');
    expect(qas).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          question: 'Preferred T-Shirt Size',
          answer: 'Medium',
        }),
        expect.objectContaining({
          question: 'Why do you want to work here?',
          answer: 'I love building developer tools.',
        }),
      ]),
    );
  });

  it('saves radio group answers for unknown questions', async () => {
    document.body.innerHTML = `
      <form>
        <fieldset>
          <legend>Are you comfortable with on-call rotations?</legend>
          <label><input type="radio" name="on_call_rotation" value="Yes" /> Yes</label>
          <label><input type="radio" name="on_call_rotation" value="No" /> No</label>
        </fieldset>
      </form>
    `;
    learner.start();

    const radios = Array.from(document.querySelectorAll<HTMLInputElement>('input[type="radio"]'));
    radios.forEach(makeVisible);

    radios[1].checked = true;
    radios[1].dispatchEvent(new Event('change', { bubbles: true }));

    await new Promise((r) => setTimeout(r, 40));
    await learner.flush();

    const qas = await getLearnedQAs();
    expect(qas).toHaveLength(1);
    expect(qas[0].question).toBe('Are you comfortable with on-call rotations?');
    expect(qas[0].answer).toBe('No');
  });

  it('flushes pending input edits on form submit without waiting for change event', async () => {
    document.body.innerHTML = `
      <form id="app-form">
        <label for="clearance">Security Clearance Level</label>
        <input id="clearance" name="clearance_level" type="text" />
        <button type="submit">Submit</button>
      </form>
    `;
    learner.start();

    const form = document.getElementById('app-form') as HTMLFormElement;
    const clearance = document.getElementById('clearance') as HTMLInputElement;
    makeVisible(clearance);

    clearance.value = 'Secret';
    clearance.dispatchEvent(new Event('input', { bubbles: true }));

    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await learner.flush();

    const qas = await getLearnedQAs();
    expect(qas).toHaveLength(1);
    expect(qas[0].question).toBe('Security Clearance Level');
    expect(qas[0].answer).toBe('Secret');
  });

  it('ignores synthetic events dispatched by executeFillInstructions', async () => {
    document.body.innerHTML = `
      <form>
        <label for="hobby">Favorite Weekend Activity</label>
        <input id="hobby" name="weekend_activity" type="text" />
      </form>
    `;
    learner.start();

    const hobby = document.getElementById('hobby') as HTMLInputElement;
    makeVisible(hobby);

    const fields = scanDocumentForms(document);
    expect(fields).toHaveLength(1);

    await executeFillInstructions([
      {
        fieldId: fields[0].fieldId,
        value: 'Hiking',
        overwriteExisting: false,
      },
    ]);

    await new Promise((r) => setTimeout(r, 40));
    await learner.flush();

    const qas = await getLearnedQAs();
    expect(qas).toHaveLength(0);
  });
});
