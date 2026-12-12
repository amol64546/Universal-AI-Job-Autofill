import { ATSAdapter, ATSJobHints, defaultDetectStep } from './base-adapter';
import { cleanText } from '../utils/dom-utils';

export class ICIMSAdapter implements ATSAdapter {
  readonly platform = 'icims' as const;

  detect(hostname: string, doc: Document): boolean {
    return (
      hostname.includes('icims.com') ||
      Boolean(doc.querySelector('#icims_content_iframe, .iCIMS_MainWrapper, form[name="icimsForm"]'))
    );
  }

  detectStep(doc: Document) {
    return defaultDetectStep(doc);
  }

  extractJobHints(doc: Document): ATSJobHints {
    const title = cleanText(doc.querySelector('.iCIMS_Header, h1')?.textContent);
    const company = cleanText(doc.querySelector('meta[property="og:site_name"]')?.getAttribute('content'));
    const jdText = cleanText(doc.querySelector('.iCIMS_JobContent, .iCIMS_MainWrapper')?.textContent).slice(0, 6000);
    return { company, jobTitle: title, jdText };
  }
}
