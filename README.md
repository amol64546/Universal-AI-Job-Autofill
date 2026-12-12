# Universal AI Job Autofill (Chrome Extension MV3)

A production-quality, privacy-first Chrome Extension (Manifest V3) built with **React, TypeScript, Vite, Tailwind CSS**, and **Google Gemini AI**. It automatically detects, maps, and fills job application forms across ATS platforms and generic company career portals using your locally stored candidate profile, resumes, learned Q&A memory, and job description context.

---

## Features & Capabilities

### 1. Candidate Profile Management
- Full CRUD in `chrome.storage.local` for:
  - **Personal Information**: Full name, first/last name, email, phone, city, country, LinkedIn, GitHub, and portfolio URLs.
  - **Professional Information**: Current job title, total years of experience, current/previous company, current & expected CTC/salary, notice period, availability to join, preferred employment type, and preferred work location.
  - **Skills**: Comma-separated editors for programming languages, frameworks, databases, cloud technologies, and tools.
  - **Education**: Add, edit, and remove multiple degree/university/graduation year entries.
  - **Additional Information**: Work authorization, relocation preference, remote work preference, and professional summary.

### 2. Resume Management & Automatic File Attachment
- **Local Parsing**: Upload `.pdf` (`pdfjs-dist`), `.docx` (`mammoth`), or `.txt` resumes locally in your browser.
- **Automatic Form Upload**: Stores the uploaded resume binary locally (up to 4 MB) and automatically attaches it to `<input type="file">` resume/CV fields using `DataTransfer`.
- **Structured Extraction**: Converts resume text into profile fields using deterministic heuristics or optional Gemini **AI Parse**, with manual text editing and one-click merge into your profile.
- **Multiple Resumes**: Store multiple resumes by job category and select your active resume.

### 3. Universal Form Detection & Filling Engine
- **Broad Control Support**:
  - Text, email, tel, URL, and textarea fields
  - Native `<select>` dropdowns and custom ARIA dropdowns (`[role="combobox"]`, `[aria-haspopup="listbox"]`)
  - Native `<input type="radio">` groups and custom ARIA `[role="radiogroup"]` controls
  - Checkboxes
  - `<input type="date">` and `<input type="month">` (auto-formats `"Immediate"`, `"2 weeks"`, `"30 days"`, and standard date strings to `YYYY-MM-DD` / `YYYY-MM`)
  - `<input type="number">` (extracts numeric values such as `"10"` from `"10 years"`)
  - `[contenteditable="true"]` rich-text boxes
  - `<input type="file">` resume upload fields
- **Framework & DOM Compatibility**:
  - Uses native prototype setters (`_valueTracker` reset) and dispatches `focus`, `input`, `change`, and `blur` events for **React, Angular, Vue**, and standard HTML forms.
  - Traverses accessible **Shadow DOM** and **same-origin iframes**, and watches dynamically rendered fields via debounced `MutationObserver`.
  - Preserves existing user-entered values by default, verifies final field values, and **never clicks Submit**.

### 4. ATS-Specific Adapters
- Automatically identifies the portal by hostname and DOM heuristics and falls back to generic detection:
  - **Greenhouse**
  - **Lever**
  - **Ashby**
  - **Workday** (including multi-step progress detection)
  - **SmartRecruiters**
  - **iCIMS**
  - **LinkedIn Easy Apply**
  - **Indeed SmartApply**
  - **Generic** company career portals

### 5. Google Gemini AI Integration
- **AI Parse**: Extracts structured profile fields from raw resume text.
- **AI Map**: Classifies ambiguous or non-standard form labels to profile keys with confidence scores.
- **Analyze JD**: Extracts job title, company, location, employment type, experience requirements, required skills, and responsibilities from the job page.
- **AI Answers**: Drafts concise, truthful answers to custom open-ended or experience questions using your profile, selected resume, and analyzed job description.
- **No Fabrication**: Prompts forbid inventing experience or qualifications; missing information returns `NEEDS_USER_INPUT`.
- **Schema Validation**: All Gemini JSON responses are validated with `zod` before use.

### 6. Learned Q&A Memory
- Automatically saves custom question answers you fill (toggleable in the **Review** tab) into `chrome.storage.local`.
- Reuses saved answers on future applications using exact normalized matching (`95%` confidence) and token-overlap similarity (`≥ 0.72` Jaccard).
- Search, edit, delete, or clear saved Q&As in the **Q&As** / **Saved Q&As** tab.

### 7. Review Before Filling & Multi-Step Support
- Inspect every detected field, confidence score, and source (`Profile`, `Saved Q&A`, or `AI Generated`) before modifying the page.
- Edit text/textarea answers, pick from dropdown/radio/checkbox options, highlight fields on the page, accept all high-confidence matches, or skip individual fields.
- Re-scan seamlessly as you advance through multi-step applications.

### 8. Application History & Complete Backup / Restore
- **Application History**: Logs company name, job title, website, ATS platform, date, and detected/filled/skipped counts locally (without storing sensitive answers).
- **Backup & Restore**: Export all data (Profile, Resumes, AI Settings, Saved Q&As, and History) to a versioned `.json` file (with optional Gemini API key inclusion, unchecked by default) and restore in **Replace** or **Merge** mode.

---

## Installation & Build

### Prerequisites
- Node.js 18+ (tested with Node 20)
- npm 9+

### Commands

```bash
# 1. Install dependencies
npm install

# 2. Run unit & integration tests (7 suites, 29 tests)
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

- **API Key Isolation**: Your Gemini API key is stored in `chrome.storage.local` and read exclusively by the MV3 background service worker ([gemini-client.ts](src/background/gemini-client.ts)). It is never exposed to webpage scripts or content scripts, and logs redact key patterns.
- **Zero Auto-Submit**: The extension never clicks Submit buttons or bypasses CAPTCHAs/MFA.
- **Cross-Origin Iframes**: Per browser same-origin policy, the content script runs in frames permitted by Chrome (`all_frames: true`), while direct parent-to-cross-origin-iframe DOM traversal is blocked by the browser.
- **Resume File Size**: Binary resume storage for automatic `<input type="file">` attachment is capped at 4 MB per file to fit within `chrome.storage.local` limits.

---

## Architecture

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full technical architecture, component communication protocol, and module layout.
