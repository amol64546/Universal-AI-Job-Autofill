import { ATSAdapter, ATSJobHints, defaultDetectStep } from './base-adapter';
import { cleanText } from '../utils/dom-utils';

export class LinkedInAdapter implements ATSAdapter {
  readonly platform = 'linkedin' as const;

  detect(hostname: string, doc: Document): boolean {
    return (
      hostname.includes('linkedin.com') ||
      Boolean(doc.querySelector('.jobs-easy-apply-modal, [data-test-modal-id="easy-apply-modal"]'))
    );
  }

  detectStep(doc: Document) {
    const modal = doc.querySelector('.jobs-easy-apply-modal, [data-test-modal-id="easy-apply-modal"]');
    if (modal) {
      const progress = modal.querySelector('progress, [role="progressbar"]');
      const label = cleanText(modal.querySelector('h3, .jobs-easy-apply-form-section__grouping')?.textContent);
      if (progress) {
        const val = Number(progress.getAttribute('value') || '0');
        const max = Number(progress.getAttribute('max') || '100');
        return {
          isMultiStep: true,
          currentStep: Math.max(1, Math.round((val / (max || 100)) * 4)),
          totalSteps: null,
          stepLabel: label || 'LinkedIn Easy Apply',
        };
      }
    }
    return defaultDetectStep(doc);
  }

  extractJobHints(doc: Document): ATSJobHints {
    const title = cleanText(
      doc.querySelector('.job-details-jobs-unified-top-card__job-title, .jobs-unified-top-card__job-title, h1')
        ?.textContent,
    );
    const company = cleanText(
      doc.querySelector('.job-details-jobs-unified-top-card__company-name, .jobs-unified-top-card__company-name')
        ?.textContent,
    );
    const jdText = cleanText(
      doc.querySelector('.jobs-description__content, #job-details')?.textContent,
    ).slice(0, 6000);
    return { company, jobTitle: title, jdText };
  }
}
