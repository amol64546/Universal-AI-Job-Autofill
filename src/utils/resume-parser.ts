import * as pdfjsLib from 'pdfjs-dist';
import mammoth from 'mammoth';
import { CandidateProfile } from '../shared/types';

function configurePdfWorker() {
  if (typeof chrome !== 'undefined' && chrome.runtime?.getURL) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = chrome.runtime.getURL('assets/pdf.worker.min.mjs');
  }
}

export async function fileToBase64(file: File): Promise<{ base64: string; mimeType: string }> {
  const MAX_BYTES = 4 * 1024 * 1024; // 4 MB cap for chrome.storage.local
  if (file.size > MAX_BYTES) {
    throw new Error('Resume file exceeds 4 MB limit for local storage.');
  }
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  const mimeType =
    file.type ||
    (file.name.toLowerCase().endsWith('.pdf')
      ? 'application/pdf'
      : file.name.toLowerCase().endsWith('.docx')
        ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        : 'text/plain');
  return { base64: btoa(binary), mimeType };
}

export async function extractTextFromFile(file: File): Promise<{ text: string; fileType: 'pdf' | 'docx' | 'txt' }> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith('.pdf')) {
    configurePdfWorker();
    const buffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buffer) }).promise;
    const pages: string[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const strings = content.items
        .map((item) => ('str' in item ? item.str : ''))
        .filter(Boolean);
      pages.push(strings.join(' '));
    }
    return { text: pages.join('\n\n').trim(), fileType: 'pdf' };
  }

  if (lower.endsWith('.docx')) {
    const buffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer: buffer });
    return { text: result.value.trim(), fileType: 'docx' };
  }

  if (lower.endsWith('.txt')) {
    const text = await file.text();
    return { text: text.trim(), fileType: 'txt' };
  }

  throw new Error('Unsupported file format. Please upload a PDF, DOCX, or TXT file.');
}

const KNOWN_LANGUAGES = [
  'TypeScript', 'JavaScript', 'Python', 'Java', 'Go', 'Golang', 'C++', 'C#', 'Rust',
  'Ruby', 'PHP', 'Swift', 'Kotlin', 'Scala', 'SQL', 'Bash',
];

const KNOWN_FRAMEWORKS = [
  'React', 'Next.js', 'Angular', 'Vue', 'Node.js', 'Express', 'NestJS', 'Spring Boot',
  'Django', 'Flask', 'FastAPI', 'Rails', '.NET', 'Tailwind CSS', 'GraphQL',
];

const KNOWN_DATABASES = [
  'PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'Elasticsearch', 'DynamoDB', 'SQLite',
  'Cassandra', 'Oracle', 'Snowflake',
];

const KNOWN_CLOUD = [
  'AWS', 'GCP', 'Google Cloud', 'Azure', 'Kubernetes', 'Docker', 'Terraform',
  'Cloudflare', 'Serverless', 'Lambda',
];

const KNOWN_TOOLS = [
  'Git', 'GitHub Actions', 'Jenkins', 'CI/CD', 'Jira', 'Linux', 'Kafka',
  'RabbitMQ', 'Prometheus', 'Grafana', 'Vite', 'Webpack',
];

function matchKeywords(text: string, dictionary: string[]): string[] {
  const found: string[] = [];
  for (const term of dictionary) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|[^a-zA-Z0-9])${escaped}([^a-zA-Z0-9]|$)`, 'i');
    if (regex.test(text)) {
      found.push(term);
    }
  }
  return found;
}

/**
 * Deterministic fallback extractor for contact info and explicit skills.
 * Never fabricates information not present in the resume text.
 */
export function extractProfileHeuristics(rawText: string): Partial<CandidateProfile> {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const emailMatch = rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = rawText.match(/(\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/);
  const linkedinMatch = rawText.match(/https?:\/\/(www\.)?linkedin\.com\/in\/[a-zA-Z0-9_-]+\/?/i);
  const githubMatch = rawText.match(/https?:\/\/(www\.)?github\.com\/[a-zA-Z0-9_-]+\/?/i);
  const expMatch = rawText.match(/(\d+(?:\.\d+)?)\+?\s+years?\s+of\s+experience/i);

  let fullName = '';
  let firstName = '';
  let lastName = '';
  if (lines.length > 0) {
    const candidateLine = lines[0];
    if (
      candidateLine.length >= 3 &&
      candidateLine.length <= 50 &&
      !candidateLine.includes('@') &&
      !/\d{3}/.test(candidateLine)
    ) {
      const parts = candidateLine.split(/\s+/).filter(Boolean);
      if (parts.length >= 2 && parts.length <= 4) {
        fullName = candidateLine;
        firstName = parts[0];
        lastName = parts[parts.length - 1];
      }
    }
  }

  return {
    ...(fullName ? { fullName, firstName, lastName } : {}),
    ...(emailMatch ? { email: emailMatch[0] } : {}),
    ...(phoneMatch ? { phone: phoneMatch[0].trim() } : {}),
    ...(linkedinMatch ? { linkedinUrl: linkedinMatch[0] } : {}),
    ...(githubMatch ? { githubUrl: githubMatch[0] } : {}),
    ...(expMatch ? { totalExperience: expMatch[1] } : {}),
    programmingLanguages: matchKeywords(rawText, KNOWN_LANGUAGES),
    frameworks: matchKeywords(rawText, KNOWN_FRAMEWORKS),
    databases: matchKeywords(rawText, KNOWN_DATABASES),
    cloudTechnologies: matchKeywords(rawText, KNOWN_CLOUD),
    toolsAndTechnologies: matchKeywords(rawText, KNOWN_TOOLS),
  };
}
