import { ExtensionMessage } from '../shared/types';
import { handleExtensionMessage } from './message-handler';

chrome.runtime.onMessage.addListener((message: ExtensionMessage, _sender, sendResponse) => {
  if (!message || !message.type || !message.type.startsWith('AI_')) {
    return false;
  }

  handleExtensionMessage(message)
    .then(sendResponse)
    .catch((err) => {
      sendResponse({
        ok: false,
        error: err instanceof Error ? err.message : 'Service worker error',
      });
    });

  return true; // Keep message channel open for async response
});
