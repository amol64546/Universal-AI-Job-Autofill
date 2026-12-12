# Universal AI Job Autofill (Chrome Extension MV3)

A production-quality, privacy-first Chrome Extension (Manifest V3) built with **React, TypeScript, Vite, Tailwind CSS**, and **Google Gemini AI**. It automatically detects and fills job application forms across ATS platforms (Greenhouse, Lever, Ashby, Workday, SmartRecruiters, iCIMS, LinkedIn Easy Apply) and generic company career portals using your locally stored candidate profile, resumes, and job description context.

---

## Key Features

- **Local Candidate Profile**: Full CRUD for personal info, professional details, skills, multiple education entries, work authorization, and preferences stored in `chrome.storage.local`.
- **Resume Manager (PDF, DOCX, TXT)**: Client-side text extraction via `pdfjs-dist` and `mammoth`, multiple resume categories, preferred resume selection, deterministic heuristic extraction, optional Gemini structured extraction, and manual editing.
- **Universal Form Detection**: Generic DOM scanner supporting standard HTML, React, Angular, Vue, dynamic forms (`MutationObserver`), accessible Shadow DOM, same-origin iframes, radio groups, checkboxes, dropdowns, and custom ARIA comboboxes.
- **ATS-Specific Adapters**: Dedicated detection and job-context extraction for Greenhouse, Lever, Ashby, Workday, SmartRecruiters, iCIMS, LinkedIn Easy Apply, and Generic portals.
- **Hybrid Field Mapping & Form Filling**: Exact label, synonym dictionary, input-type context, and Gemini AI classification for uncertain fields. Uses native property setters and dispatches `input`/`change`/`blur` events, preserves existing user values by default, verifies final values, and **never clicks Submit**.
- **AI Custom Question Answering**: Generates concise, truthful answers grounded in your real profile, selected resume, and analyzed job description. Flags missing info as `NEEDS_USER_INPUT` instead of fabricating details.
- **Review Before Filling & Multi-Step Support**: Inspect, edit, accept, skip, or highlight every field before modifying the page, and continue seamlessly across multi-step applications.
- **Application History**: Tracks company, job title, website, ATS platform, date, and field counts locally without storing sensitive answers.

---

## Installation & Build

### Prerequisites
- Node.js 18+ (tested with Node 20)
- npm 9+

### Commands

```bash
# 1. Install dependencies
npm install

# 2. Run unit & integration tests
npm test

# 3. Typecheck and build the Chrome extension into dist/
npm run build
```

For UI development iteration:
```bash
npm run dev
```

---

## Loading in Chrome Developer Mode

1. Run `npm run build` to generate the `dist/` directory.
2. Open Google Chrome and navigate to `chrome://extensions`.
3. Enable **Developer mode** (toggle in the top-right corner).
4. Click **Load unpacked**.
5. Select the `dist/` folder inside this project.
6. Pin **Universal AI Job Autofill** to your Chrome toolbar.

---

## Configuring Your Google Gemini API Key

1. Click the extension icon in Chrome and open the **AI** tab (or click **Full View** to open the Options page).
2. Obtain an API key from [Google AI Studio](https://aistudio.google.com/).
3. Paste your key into **Gemini API Key**.
4. Choose a Gemini model (default: `gemini-2.5-flash`, or enter a custom model ID).
5. Check **AI Data Consent** to allow sending relevant profile/resume excerpts and job descriptions to Gemini when you trigger AI actions.
6. Click **Save Settings**, then click **Test Gemini Connection**.

---

## Security, Privacy & Browser Limitations

- **API Key Isolation**: Your Gemini API key is stored in `chrome.storage.local` and read exclusively by the MV3 background service worker (`src/background/gemini-client.ts`). It is never exposed to webpage scripts or content scripts.
- **Zero Auto-Submit**: The extension never clicks Submit buttons or bypasses CAPTCHAs/MFA.
- **Cross-Origin Iframes**: Per browser same-origin policy, the content script runs in frames permitted by Chrome (`all_frames: true`), while direct parent-to-cross-origin-iframe DOM traversal is blocked by the browser.
- **File Inputs (`<input type="file">`)**: Browsers forbid programmatic assignment of local file paths to file inputs for security; resume file uploads on portals must still be selected manually in the browser file picker.

---

## Architecture

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full technical architecture, component communication protocol, and module layout.
# auto-form-fill-chrome-extension
