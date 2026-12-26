# Universal AI Job Autofill 1.0.0 — sandbox QA

## Follow-up after fixes

All five findings below were addressed in the working tree. The original report is retained as the baseline.

- Production build passed. PDF and DOCX libraries load on demand. The 874.79 kB shared chunk fell to about 197 kB, and the largest separate parser chunk is about 365 kB.
- All 43 tests across nine files passed, including seven new tests for scripted changes and opt-out, technical terms, manual corrections, the three AI providers and resume format instructions. Similar matches now require review even below the usual confidence threshold.
- In isolated Chrome, pre-scan notes stayed out of memory. A genuine edit saved after opting in on Home. A legacy C++ answer did not populate C#. Clear preserved the changed name. OpenAI guidance and TXT instructions appeared correctly. Generated PDF and DOCX samples parsed successfully.
- Read-only scans identified 35 fields on a Discord Greenhouse application and 12 on an OpenAI Ashby application. The Spotify Lever board was recognized but exposed no application fields. Live counts measure detection only. No live forms were filled or submitted.
- Reload the unpacked extension and refresh previously open tabs. Check Saved Q&As for stale or unrelated information collected by prior builds. Existing answers were retained. Ambiguous past overwrites cannot be reconstructed.
- Remaining coverage gaps include live AI calls, end-to-end portal fills, iframe and multi-step workflows, and storage limit testing.

## Original pre-fix results

Tested 26 December 2026 at commit `fa6f1a9` on Windows, Node 24.14.0 and headless Chrome 159.0.8154.113. The release build loaded unpacked in temporary browser profiles. Tests used synthetic data on a loopback HTTP server. No job applications were submitted and no live AI requests were made.

**Recommendation — hold broad rollout until findings 1 and 2 are fixed.** The extension can retain unrelated text before the first scan and place a saved answer into a materially different question.

## Execution and coverage

| Check | Result | Evidence and scope |
|---|---|---|
| `npm.cmd run build` | Pass | TypeScript and both Vite builds succeeded. One 874.79 kB minified JS chunk exceeded Vite's 500 kB warning threshold. No performance measurements taken. |
| `npm.cmd test -- --reporter=verbose` | 36/36 pass | Eight files in 8.04 seconds. The Gemini 429 message was expected in the mocked retry test. |
| Chrome startup | Pass | Loaded dist through Chrome DevTools Protocol. Opened options and popup HTML as extension tabs. Used the popup controls while the local form tab was active. Toolbar popup lifecycle was outside this check. |
| Generic scan | Pass | Detected notes, first name, prefilled email and resume. Excluded a password input. |
| Fill and preserve | Pass | Seeded first name Ada in storage. Popup filled it. A separate direct fill message targeting a prefilled email with overwrite disabled preserved its original value and reported a skip. |
| Resume | Pass for TXT | Supplied resume.txt through the options file input. Extracted 27 characters, selected it and observed resume.txt on the page file input after autofill. No server upload tested. |
| Review and history | Partial | Review displayed sources and confidence. History recorded 4 detected, 3 filled and 0 skipped. The prefilled email was outside those three instructions. One successful insertion was semantically wrong, as described below. |
| Clear | Partial | Cleared the tracked input but also erased a later correction. |

### Automated suite breakdown

| Test group | Passed | Coverage |
|---|---:|---|
| Field mapping | 5 | Synonyms, type inference, missing values, custom questions, duplicate labels |
| Storage backup | 4 | Default key omission, replace, merge, malformed imports |
| Q&A memory | 3 | Save/update, similar matches, backup round trip |
| Page learning | 4 | Custom vs standard fields, radios, submit flush, extension fill suppression |
| AI client and parser | 9 | Response validation, missing consent/key, invalid credentials, retries, provider routing with mocks |
| Portal adapters | 5 | Greenhouse, Lever, Workday, Indeed, Ashby, SmartRecruiters, iCIMS, LinkedIn and generic detection on fixtures |
| Form integration | 5 | Simulated forms, preservation, no submission, events, mutations, files, date/number fields, radio groups, checkboxes and custom dropdowns |
| Profile editor | 1 | Comma-separated skill entry and save |

## Reproduced findings

### 1. High — unrelated page text enters saved Q&A before activation

On a fresh profile, open a local page titled Book club with a textarea wrapped in a label reading “Private reading notes”. Set the value to “secret book notes”, dispatch a bubbling change event and wait 700 ms. Before scanning, inspect chrome.storage.local from the extension options page. The text is already present. This proves local collection, including from a scripted change event. No external disclosure was observed.

The manifest covers HTTP and HTTPS frames. In src/content/content.ts the learner starts automatically. In src/content/page-qa-learner.ts unknown and custom fields qualify for storage. The Review checkbox in src/popup/App.tsx controls saving after a fill only. My earlier description overstated that control.

**Fix and retest.** Require explicit learning opt-in for a selected application, enforce it in the page listener, and ignore unrelated pages and scripted edits. Check storage before activation, after opt-out and after navigating away. Existing users should inspect Saved Q&As for unrelated entries.

### 2. High — C++ and C# questions share a saved answer

On a local form, enter a unique test answer under “Describe your C++ projects” and trigger change. Wait for learning. Change the label to “Describe your C# projects”, empty the field, reload the popup to refresh memory, then click Scan Application and Autofill Form. Chrome inserted the C++ answer. Review showed Saved Q&A at 95% confidence. No AI was involved.

In src/storage/qa-memory-storage.ts, normalizeQuestion removes both + and #. The matcher treats the results as identical. src/content/field-mapper.ts accepts the match above the configured threshold.

**Fix and retest.** Preserve meaningful technology tokens, rebuild normalized keys from original questions, and require review for ambiguous matches. Test C, C++, C# and an identical-question positive control.

### 3. Medium — Clear Filled Fields deletes subsequent manual edits

Fill First Name with Ada. Change it to “My correction” and dispatch an input event. Send CLEAR_FILLED_FIELDS. The response reported one cleared field and the value became empty. The test used the content script message directly.

In src/content/form-filler.ts, clearExtensionFilledFields tracks field IDs without checking the latest value against the value inserted. Preserve later edits and restore the previous value only for unchanged fills. Verify both edited and untouched controls.

### 4. Medium — dashboard instructs OpenAI users to enter a Gemini key

Set the stored provider to openai without credentials and reload popup.html. The dashboard still showed Gemini AI and asked for a Google Gemini key. src/popup/pages/DashboardPage.tsx hardcodes those labels. Use the selected provider name consistently in status and success messages. Test each provider with and without a configured key. This is a display issue. Mock routing tests passed.

### 5. Low — resume upload instructions omit TXT

Open Settings → Resumes. The page lists PDF and DOCX only. The file input accepts .txt and the browser test successfully parsed and attached one. Update the copy in src/options/ResumeSettings.tsx to list all three formats.

## Remaining uncertainty

Live recruiting sites, real provider authentication and answer quality, PDF/DOCX parsing, scanned PDFs, multiple resume switching, browser storage limits, backup downloads and imports through the UI, cross-origin frames, Shadow DOM, real multi-step navigation and popup close/reopen behavior remain unverified. Fixture detection alone cannot establish live portal compatibility. The Chrome probes were ad hoc and are outside the 36 automated tests. No fixes were applied.
