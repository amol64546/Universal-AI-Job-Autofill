import { ATSAdapter, ATSJobHints, defaultDetectStep } from './base-adapter';
import { cleanText } from '../utils/dom-utils';

export class LeverAdapter implements ATSAdapter {
  readonly platform = 'lever' as const;

  detect(hostname: string, doc: Document): boolean {
    return (
      hostname.includes('lever.co') ||
      Boolean(doc.querySelector('.posting-headline, form.application-form[action*="lever"]'))
    );
  }

  detectStep(doc: Document) {
    return defaultDetectStep(doc);
  }

  extractJobHints(doc: Document): ATSJobHints {
    const title = cleanText(doc.querySelector('.posting-headline h2, h1')?.textContent);
    const company = cleanText(doc.querySelector('.main-header-logo img')?.getAttribute('alt'));
    const jdText = cleanText(doc.querySelector('.posting-page, .section-wrapper')?.textContent).slice(0, 6000);
    return { company, jobTitle: title, jdText };
  }
}
