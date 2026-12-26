import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { DashboardPage } from '../../src/popup/pages/DashboardPage';
import { ResumeSettings } from '../../src/options/ResumeSettings';
import { AI_PROVIDER_LABELS, DEFAULT_AI_SETTINGS, EMPTY_PROFILE } from '../../src/shared/constants';

afterEach(cleanup);

it.each(['gemini', 'openai', 'anthropic'] as const)('shows %s key guidance', provider => {
  const noop = vi.fn();
  const { container } = render(
    <DashboardPage
      profile={EMPTY_PROFILE}
      settings={{ ...DEFAULT_AI_SETTINGS, provider }}
      activeResume={null}
      scanResult={null}
      jobDescription={null}
      busyAction={null}
      onScan={noop}
      onAnalyzeJD={noop}
      onAutofillHighConfidence={noop}
      onOpenReview={noop}
      onClearFilled={noop}
    />,
  );
  expect(container.textContent).toContain('Add your ' + AI_PROVIDER_LABELS[provider] + ' API key');
  if (provider !== 'gemini') expect(container.textContent).not.toContain('Gemini');
});

it('lists every accepted resume format', async () => {
  const { container, findByText } = render(<ResumeSettings />);
  await findByText(/Upload PDF, DOCX or TXT/);
  expect(container.querySelector('input[type=file]')?.getAttribute('accept')).toBe('.pdf,.docx,.txt');
});
