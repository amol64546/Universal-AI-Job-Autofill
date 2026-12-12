import { ATSAdapter, ATSJobHints, defaultDetectStep } from './base-adapter';
import { cleanText } from '../utils/dom-utils';

export class SmartRecruitersAdapter implements ATSAdapter {
  readonly platform = 'smartrecruiters' as const;

  detect(hostname: string, doc: Document): boolean {
    return (
      hostname.includes('smartrecruiters.com') ||
      Boolean(doc.querySelector('oc-app, [data-test="application-form"]'))
    );
  }

  detectStep(doc: Document) {
    return defaultDetectStep(doc);
  }

  extractJobHints(doc: Document): ATSJobHints {
    const title = cleanText(doc.querySelector('h1.job-title, h1')?.textContent);
    const company = cleanText(doc.querySelector('.company-name, .header-logo img')?.getAttribute('alt'));
    const jdText = cleanText(doc.querySelector('.job-sections, main')?.textContent).slice(0, 6000);
    return { company, jobTitle: title, jdText };
  }
}
