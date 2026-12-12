import { ATSAdapter, ATSJobHints, defaultDetectStep } from './base-adapter';
import { cleanText } from '../utils/dom-utils';

export class GreenhouseAdapter implements ATSAdapter {
  readonly platform = 'greenhouse' as const;

  detect(hostname: string, doc: Document): boolean {
    return (
      hostname.includes('greenhouse.io') ||
      Boolean(doc.querySelector('#grnhse_app, form#application_form[action*="greenhouse"], [data-source="greenhouse"]'))
    );
  }

  detectStep(doc: Document) {
    return defaultDetectStep(doc);
  }

  extractJobHints(doc: Document): ATSJobHints {
    const title = cleanText(doc.querySelector('.app-title, h1.heading, h1')?.textContent);
    const company = cleanText(doc.querySelector('.company-name, span.company-name')?.textContent).replace(
      /^at\s+/i,
      '',
    );
    const jdText = cleanText(doc.querySelector('#content, .content, #job_description')?.textContent).slice(0, 6000);
    return { company, jobTitle: title, jdText };
  }
}
