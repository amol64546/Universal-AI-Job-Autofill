import { ATSAdapter, ATSJobHints, defaultDetectStep } from './base-adapter';
import { cleanText } from '../utils/dom-utils';

export class AshbyAdapter implements ATSAdapter {
  readonly platform = 'ashby' as const;

  detect(hostname: string, doc: Document): boolean {
    return (
      hostname.includes('ashbyhq.com') ||
      Boolean(doc.querySelector('[class*="ashby-job-posting"], #ashby_embed'))
    );
  }

  detectStep(doc: Document) {
    return defaultDetectStep(doc);
  }

  extractJobHints(doc: Document): ATSJobHints {
    const title = cleanText(doc.querySelector('h1.ashby-job-posting-heading, h1')?.textContent);
    const company = cleanText(doc.querySelector('meta[property="og:site_name"]')?.getAttribute('content'));
    const jdText = cleanText(
      doc.querySelector('[class*="ashby-job-posting-brief-details"], main')?.textContent,
    ).slice(0, 6000);
    return { company, jobTitle: title, jdText };
  }
}
