import { ATSAdapter, ATSJobHints, defaultDetectStep } from './base-adapter';
import { cleanText } from '../utils/dom-utils';

export class WorkdayAdapter implements ATSAdapter {
  readonly platform = 'workday' as const;

  detect(hostname: string, doc: Document): boolean {
    return (
      hostname.includes('myworkdayjobs.com') ||
      hostname.includes('workday.com') ||
      Boolean(doc.querySelector('[data-automation-id="workdayApplication"], [data-automation-id="jobPostingHeader"]'))
    );
  }

  detectStep(doc: Document) {
    const baseStep = defaultDetectStep(doc);
    if (baseStep.isMultiStep && baseStep.totalSteps) {
      return baseStep;
    }
    const progressEl = doc.querySelector('[data-automation-id="progressBar"], [data-automation-id="stepHeader"]');
    if (progressEl) {
      const text = cleanText(progressEl.textContent || progressEl.getAttribute('aria-valuetext'));
      const activeIndex = Array.from(doc.querySelectorAll('[data-automation-id="progressBar"] li')).findIndex((li) =>
        li.getAttribute('aria-current') === 'step' || li.className.includes('active'),
      );
      const total = doc.querySelectorAll('[data-automation-id="progressBar"] li').length || null;
      return {
        isMultiStep: true,
        currentStep: activeIndex >= 0 ? activeIndex + 1 : 1,
        totalSteps: total,
        stepLabel: text || 'Workday Application Step',
      };
    }
    return baseStep;
  }

  extractJobHints(doc: Document): ATSJobHints {
    const title = cleanText(doc.querySelector('[data-automation-id="jobPostingHeader"], h2, h1')?.textContent);
    const company = cleanText(doc.querySelector('meta[property="og:site_name"]')?.getAttribute('content'));
    const jdText = cleanText(doc.querySelector('[data-automation-id="jobPostingDescription"], main')?.textContent).slice(
      0,
      6000,
    );
    return { company, jobTitle: title, jdText };
  }
}
