import { ATSAdapter, ATSJobHints, defaultDetectStep } from './base-adapter';
import { cleanText } from '../utils/dom-utils';

export class GenericAdapter implements ATSAdapter {
  readonly platform = 'generic' as const;

  detect(_hostname: string, _doc: Document): boolean {
    return true;
  }

  detectStep(doc: Document) {
    return defaultDetectStep(doc);
  }

  extractJobHints(doc: Document): ATSJobHints {
    const titleEl =
      doc.querySelector('h1') ||
      doc.querySelector('[class*="job-title" i], [data-testid*="job-title" i]');
    const companyMeta =
      doc.querySelector('meta[property="og:site_name"]')?.getAttribute('content') || '';

    const jdContainer =
      doc.querySelector(
        '[class*="job-description" i], [id*="job-description" i], [class*="description" i], main, article',
      ) || doc.body;

    return {
      company: cleanText(companyMeta),
      jobTitle: cleanText(titleEl?.textContent),
      jdText: cleanText(jdContainer?.textContent).slice(0, 6000),
    };
  }
}
