import { describe, it, expect } from 'vitest';
import { resolveATSAdapter } from '../../src/adapters/adapter-registry';
import {
  GREENHOUSE_FIXTURE_HTML,
  LEVER_FIXTURE_HTML,
  WORKDAY_MULTISTEP_FIXTURE_HTML,
} from '../fixtures/ats-fixtures';

describe('ATS Adapters', () => {
  it('detects Greenhouse and extracts job hints', () => {
    document.body.innerHTML = GREENHOUSE_FIXTURE_HTML;
    const adapter = resolveATSAdapter('boards.greenhouse.io', document);
    expect(adapter.platform).toBe('greenhouse');
    const hints = adapter.extractJobHints(document);
    expect(hints.jobTitle).toBe('Senior Backend Engineer');
    expect(hints.company).toBe('Acme Cloud');
  });

  it('detects Lever by hostname or DOM', () => {
    document.body.innerHTML = LEVER_FIXTURE_HTML;
    const adapter = resolveATSAdapter('jobs.lever.co', document);
    expect(adapter.platform).toBe('lever');
    expect(adapter.extractJobHints(document).jobTitle).toBe('Frontend Platform Engineer');
  });

  it('detects Workday multi-step progress', () => {
    document.body.innerHTML = WORKDAY_MULTISTEP_FIXTURE_HTML;
    const adapter = resolveATSAdapter('company.myworkdayjobs.com', document);
    expect(adapter.platform).toBe('workday');
    const step = adapter.detectStep(document);
    expect(step.isMultiStep).toBe(true);
    expect(step.currentStep).toBe(2);
    expect(step.totalSteps).toBe(4);
  });

  it('detects Indeed SmartApply and extracts step from URL/DOM', () => {
    document.body.innerHTML = `
      <div class="ia-Questions">
        <h1 class="ia-Questions-title">Questions from Employer</h1>
        <div role="progressbar"></div>
      </div>
    `;
    const adapter = resolveATSAdapter('smartapply.indeed.com', document);
    expect(adapter.platform).toBe('indeed');
    const step = adapter.detectStep(document);
    expect(step.isMultiStep).toBe(true);
  });

  it('detects Ashby, SmartRecruiters, iCIMS, LinkedIn, and falls back to Generic', () => {
    document.body.innerHTML = '<div><h1>Engineer</h1></div>';
    expect(resolveATSAdapter('jobs.ashbyhq.com', document).platform).toBe('ashby');
    expect(resolveATSAdapter('jobs.smartrecruiters.com', document).platform).toBe('smartrecruiters');
    expect(resolveATSAdapter('careers.icims.com', document).platform).toBe('icims');
    expect(resolveATSAdapter('www.linkedin.com', document).platform).toBe('linkedin');
    expect(resolveATSAdapter('careers.customstartup.io', document).platform).toBe('generic');
  });
});
