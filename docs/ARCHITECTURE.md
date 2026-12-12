# Technical Architecture & Design Document

## 1. System Overview

**Universal AI Job Autofill** is a privacy-first, local-only Chrome Extension (Manifest V3) built with React, TypeScript, Vite, and Tailwind CSS. It detects job application forms across ATS platforms and generic career sites, maps fields to a structured candidate profile using a hybrid deterministic + AI strategy, generates tailored answers to custom questions using Google Gemini, and fills forms safely via native DOM interactions without ever auto-submitting.

---

## 2. Architecture & Component Responsibilities

### 2.1 Extension Contexts (MV3)

1. **Popup UI (`src/popup/`) & Options Page (`src/options/`)**
   - React + Tailwind CSS SPA interfaces.
   - Manages Candidate Profile, Resume Manager, AI Settings, Application Assistant, Review Before Filling, and Application History.
   - Communicates with the Background Service Worker via `chrome.runtime.sendMessage` and with the active tab's Content Script via `chrome.tabs.sendMessage` (or routed through background).

2. **Background Service Worker (`src/background/`)**
   - **Security boundary for Gemini API**: Holds and reads the Gemini API key from `chrome.storage.local`. Never exposes the key to content scripts or webpage contexts.
   - Executes all `fetch` calls to `https://generativelanguage.googleapis.com`.
   - Validates all AI responses with `zod` schemas before returning them.
   - Handles rate limits, retries with exponential backoff, and structured error reporting.

3. **Content Script (`src/content/`)**
   - Injected into web pages (`<all_urls>` or active tab) as a self-contained IIFE bundle.
   - **DOM Scanner & Form Detector**: Traverses standard DOM, accessible Shadow DOM, and same-origin iframes; uses `MutationObserver` (debounced) to detect dynamically rendered fields and multi-step transitions.
   - **ATS Adapter Registry (`src/adapters/`)**: Identifies the ATS platform (Greenhouse, Lever, Ashby, Workday, SmartRecruiters, iCIMS, LinkedIn Easy Apply, or Generic) via hostname and DOM heuristics.
   - **Field Mapper**: Runs deterministic matching (exact label, synonym dictionary, input type/context) and flags low-confidence/custom fields for AI classification.
   - **Form Filler**: Uses native value setters (`HTMLInputElement.prototype.value` / `HTMLTextAreaElement.prototype.value` / `HTMLSelectElement.prototype.value`) to support React/Angular/Vue controlled components, dispatches `input`, `change`, and `blur` events, verifies final values, and preserves existing user values by default.
   - **Job Description Extractor**: Extracts structured JD context (title, company, responsibilities, requirements) from the page.

4. **Storage Layer (`src/storage/`)**
   - Wraps `chrome.storage.local` with typed, schema-validated CRUD helpers:
     - `profile-storage.ts`: Candidate profile data
     - `resume-storage.ts`: Uploaded resumes (metadata, extracted text, structured profile, active selection)
     - `settings-storage.ts`: Gemini API key, selected model, autofill preferences (e.g., overwrite existing values, consent flag)
     - `history-storage.ts`: Application history records (no sensitive answers stored by default)

---

## 3. Component Communication Design

```
+-------------------+       chrome.runtime.sendMessage        +------------------------+
|   Popup / Options | <-------------------------------------> | Background Service     |
|   (React UI)      |                                         | Worker                 |
+-------------------+                                         | - GeminiClient         |
         |                                                    | - MessageHandler       |
         | chrome.tabs.sendMessage                            | - PromptBuilder        |
         v                                                    +------------------------+
+-------------------+                                                     ^
|  Content Script   |                                                     |
|  - FormDetector   | --- (if AI needed, Popup or Content requests via ---+
|  - ATS Adapters   |     Background; API key never leaves Background)
|  - FieldMapper    |
|  - FormFiller     |
|  - JDExtractor    |
+-------------------+
```

### Typed Message Protocol (`src/shared/types.ts`)
Every message between Popup, Content Script, and Background uses a discriminated union `ExtensionMessage`:
- `SCAN_FORM` -> returns `ScanResult` (platform, fields, step info, JD summary)
- `FILL_FIELDS` -> receives `FillInstruction[]`, returns `FillReport`
- `CLEAR_FILLED_FIELDS` -> clears fields filled by the extension in the current session
- `HIGHLIGHT_FIELD` -> scrolls to and highlights a field on the page
- `AI_PARSE_RESUME` -> sends raw resume text to Background -> returns structured `Partial<CandidateProfile>`
- `AI_MAP_FIELDS` -> sends normalized field metadata (no DOM refs) + minimal profile keys -> returns `AIMappingResult[]`
- `AI_GENERATE_ANSWERS` -> sends custom questions + relevant profile/resume/JD context -> returns `AIAnswerResult[]`
- `AI_ANALYZE_JD` -> sends raw JD text -> returns `JobDescription`
- `AI_TEST_CONNECTION` -> tests Gemini API key & selected model

---

## 4. Security & Privacy Architecture

1. **API Key Isolation**: Stored in `chrome.storage.local`, read exclusively by `src/background/gemini-client.ts`. Never passed to content scripts or logged.
2. **Prompt Injection Defense**: Webpage text (labels, JD, form questions) is wrapped in explicit untrusted-data delimiters in Gemini prompts, with system instructions forbidding instruction override.
3. **Data Minimization**: Only the profile/resume fields relevant to the current task are sent to Gemini, and only after explicit user consent.
4. **Zero Auto-Submit**: `FormFiller` explicitly filters out `submit` buttons and never triggers form submission.
5. **Schema Validation**: All Gemini JSON outputs are parsed and validated with `zod` before use; malformed or missing fields fall back to `NEEDS_USER_INPUT` / `UNKNOWN`.

---

## 5. Dependencies

### Production
- `react`, `react-dom`: UI framework
- `lucide-react`: Icon library
- `pdfjs-dist`: Client-side PDF text extraction
- `mammoth`: Client-side DOCX text extraction
- `zod`: Runtime schema validation for AI responses & storage

### Development
- `typescript`: Type safety
- `vite`, `@vitejs/plugin-react`: Build tooling (ESM for UI/background, IIFE for content script)
- `tailwindcss`, `postcss`, `autoprefixer`: Styling
- `@types/react`, `@types/react-dom`, `@types/chrome`: Type definitions
- `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`: Unit & integration testing

---

## 6. Development Roadmap

- **Phase 1**: Project initialization, MV3 `manifest.json`, Vite dual-bundle config, Tailwind setup, shared types, storage layer, and Popup UI shell.
- **Phase 2**: Candidate Profile CRUD UI + Resume Manager (PDF/DOCX parsing, multiple resumes, structured extraction, manual editing).
- **Phase 3**: Generic DOM Form Scanner, normalized field representation, Shadow DOM & iframe support, MutationObserver.
- **Phase 4**: Deterministic + hybrid Field Mapper & native Form Filler (React/Angular/Vue support, verification, no-overwrite guard).
- **Phase 5**: Background Gemini Client, structured JSON prompts, JD analyzer, AI field classifier, and custom question answer generator.
- **Phase 6**: ATS-specific adapters (Greenhouse, Lever, Ashby, Workday, SmartRecruiters, iCIMS, LinkedIn Easy Apply, Generic).
- **Phase 7**: Multi-step application workflow, Review Before Filling UI, and Application History.
- **Phase 8**: Comprehensive unit & integration tests with HTML ATS fixtures, security review, and README documentation.
