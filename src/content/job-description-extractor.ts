import { resolveATSAdapter } from '../adapters/adapter-registry';

export function extractJobContextFromPage(doc: Document = document, hostname = window.location.hostname) {
  const adapter = resolveATSAdapter(hostname, doc);
  const hints = adapter.extractJobHints(doc);
  return {
    platform: adapter.platform,
    stepInfo: adapter.detectStep(doc),
    companyGuess: hints.company || hostname.replace(/^www\./, '').split('.')[0] || '',
    jobTitleGuess: hints.jobTitle || doc.title.split('|')[0].split('-')[0].trim(),
    jobDescriptionText: hints.jdText,
  };
}
