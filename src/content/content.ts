import { ExtensionMessage, ScanResult } from '../shared/types';
import { scanDocumentForms } from './dom-scanner';
import {
  clearExtensionFilledFields,
  executeFillInstructions,
  highlightFieldOnPage,
} from './form-filler';
import { extractJobContextFromPage } from './job-description-extractor';
import { FormMutationObserver } from './mutation-observer';
import { createPageQALearner } from './page-qa-learner';

function buildScanResult(): ScanResult {
  const fields = scanDocumentForms(document);
  const context = extractJobContextFromPage(document, window.location.hostname);

  return {
    url: window.location.href,
    hostname: window.location.hostname,
    atsPlatform: context.platform,
    fields,
    stepInfo: context.stepInfo,
    jobDescriptionText: context.jobDescriptionText,
    companyGuess: context.companyGuess,
    jobTitleGuess: context.jobTitleGuess,
  };
}

let lastFieldCount = 0;

const mutationObserver = new FormMutationObserver(() => {
  const fields = scanDocumentForms(document);
  if (fields.length !== lastFieldCount) {
    lastFieldCount = fields.length;
    chrome.runtime
      .sendMessage({
        type: 'FORM_MUTATION_DETECTED',
        payload: { fieldCount: fields.length, url: window.location.href },
      })
      .catch(() => {
        // Popup may not be open; ignore
      });
  }
});

const pageQALearner = createPageQALearner(document);

if (typeof document !== 'undefined' && document.body) {
  mutationObserver.start(document.body);
  pageQALearner.start();
}

chrome.runtime.onMessage.addListener((message: ExtensionMessage, _sender, sendResponse) => {
  try {
    switch (message.type) {
      case 'SCAN_FORM': {
        const result = buildScanResult();
        // Do not let empty third-party/tracking iframes hijack the top frame's SCAN_FORM response
        if (window !== window.top && result.fields.length === 0) {
          return false;
        }
        lastFieldCount = result.fields.length;
        sendResponse({ ok: true, data: result });
        return false;
      }
      case 'FILL_FIELDS': {
        executeFillInstructions(message.payload.instructions)
          .then((report) => sendResponse({ ok: true, data: report }))
          .catch((err) =>
            sendResponse({
              ok: false,
              error: err instanceof Error ? err.message : 'Fill failed',
            }),
          );
        return true;
      }
      case 'CLEAR_FILLED_FIELDS': {
        const clearedCount = clearExtensionFilledFields();
        sendResponse({ ok: true, data: { clearedCount } });
        return false;
      }
      case 'HIGHLIGHT_FIELD': {
        const highlighted = highlightFieldOnPage(message.payload.fieldId);
        sendResponse({ ok: true, data: { highlighted } });
        return false;
      }
      default:
        return false;
    }
  } catch (err) {
    sendResponse({
      ok: false,
      error: err instanceof Error ? err.message : 'Content script error',
    });
    return false;
  }
});
