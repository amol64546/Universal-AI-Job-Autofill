import { ATSAdapter, ATSJobHints, defaultDetectStep } from './base-adapter';
import { cleanText } from '../utils/dom-utils';

export class IndeedAdapter implements ATSAdapter {
  readonly platform = 'indeed' as const;

  detect(hostname: string, doc: Document): boolean {
    return (
      hostname.includes('indeed.com') ||
      Boolean(doc.querySelector('.ia-Questions, [data-testid="ia-header"], [class*="ia-BasePage"]'))
    );
  }

  detectStep(doc: Document) {
    const base = defaultDetectStep(doc);
    if (base.isMultiStep) return base;

    const urlMatch = typeof window !== 'undefined' ? window.location.pathname.match(/\/questions\/(\d+)/) : null;
    const progress = doc.querySelector('[role="progressbar"]');
    if (urlMatch || progress) {
      return {
        isMultiStep: true,
        currentStep: urlMatch ? Number(urlMatch[1]) : 1,
        totalSteps: null,
        stepLabel: cleanText(doc.querySelector('h1, .ia-Questions-title')?.textContent) || 'Indeed SmartApply',
      };
    }
    return base;
  }

  extractJobHints(doc: Document): ATSJobHints {
    const title = cleanText(
      doc.querySelector('[data-testid="job-title"], .ia-JobHeader-title, h1')?.textContent,
    );
    const company = cleanText(
      doc.querySelector('[data-testid="company-name"], .ia-JobHeader-company')?.textContent,
    );
    const jdText = cleanText(
      doc.querySelector('[data-testid="job-description"], .ia-JobDescription, main')?.textContent,
    ).slice(0, 6000);
    return { company, jobTitle: title, jdText };
  }
}
