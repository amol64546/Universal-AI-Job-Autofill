import { ATSPlatform, StepInfo } from '../shared/types';
import { cleanText } from '../utils/dom-utils';

export interface ATSJobHints {
  company: string;
  jobTitle: string;
  jdText: string;
}

export interface ATSAdapter {
  readonly platform: ATSPlatform;
  detect(hostname: string, doc: Document): boolean;
  detectStep(doc: Document): StepInfo;
  extractJobHints(doc: Document): ATSJobHints;
}

export function defaultDetectStep(doc: Document): StepInfo {
  const progressBar = doc.querySelector('[role="progressbar"], .progress-bar, .step-indicator, [data-automation-id="progressBar"]');
  const stepText =
    progressBar?.getAttribute('aria-valuetext') ||
    progressBar?.textContent ||
    doc.querySelector('.step-title, .current-step, [aria-current="step"]')?.textContent ||
    '';

  const match = stepText.match(/(?:step\s*)?(\d+)\s*(?:of|\/)\s*(\d+)/i);
  if (match) {
    return {
      isMultiStep: true,
      currentStep: Number(match[1]),
      totalSteps: Number(match[2]),
      stepLabel: cleanText(stepText),
    };
  }

  const nextBtn = doc.querySelector(
    'button[data-automation-id="bottom-navigation-next-button"], button[aria-label*="Next" i], button[aria-label*="Continue" i]',
  );
  if (nextBtn) {
    return {
      isMultiStep: true,
      currentStep: 1,
      totalSteps: null,
      stepLabel: cleanText(stepText) || 'Multi-step form',
    };
  }

  return {
    isMultiStep: false,
    currentStep: 1,
    totalSteps: 1,
    stepLabel: 'Single page',
  };
}
