import { FieldOption } from '../shared/types';

export type SearchRoot = Document | ShadowRoot;

/**
 * Recursively collects Document, open ShadowRoots, and same-origin iframe Documents.
 */
export function collectAccessibleRoots(root: SearchRoot = document): SearchRoot[] {
  const roots: SearchRoot[] = [root];
  const visited = new Set<SearchRoot>([root]);

  function walk(current: SearchRoot) {
    const elements = current.querySelectorAll('*');
    for (const el of Array.from(elements)) {
      if (el.shadowRoot && !visited.has(el.shadowRoot)) {
        visited.add(el.shadowRoot);
        roots.push(el.shadowRoot);
        walk(el.shadowRoot);
      }
      if (el.tagName === 'IFRAME') {
        try {
          const iframeDoc = (el as HTMLIFrameElement).contentDocument;
          if (iframeDoc && !visited.has(iframeDoc)) {
            visited.add(iframeDoc);
            roots.push(iframeDoc);
            walk(iframeDoc);
          }
        } catch {
          // Cross-origin iframe: cannot access per browser same-origin policy
        }
      }
    }
  }

  walk(root);
  return roots;
}

export function isElementVisible(el: HTMLElement): boolean {
  if (!el.isConnected) return false;
  if (el instanceof HTMLInputElement && el.type === 'hidden') return false;

  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden') {
    return false;
  }

  // Custom-styled radios and checkboxes (e.g., Indeed Mosaic, Tailwind sr-only) often use opacity: 0 or 1px size
  const isCheckable =
    el instanceof HTMLInputElement && (el.type === 'radio' || el.type === 'checkbox');
  if (!isCheckable && style.opacity === '0') {
    return false;
  }

  // In JSDOM, getBoundingClientRect() returns 0x0 for everything; only enforce size check in real layout engines
  const rect = el.getBoundingClientRect();
  const hasLayoutEngine = typeof navigator !== 'undefined' && !navigator.userAgent.includes('jsdom');
  if (hasLayoutEngine && rect.width === 0 && rect.height === 0) {
    if (isCheckable && el.parentElement) {
      const parentRect = el.parentElement.getBoundingClientRect();
      return parentRect.width > 0 || parentRect.height > 0;
    }
    return false;
  }

  return true;
}

export function cleanText(text: string | null | undefined): string {
  return (text ?? '').replace(/\s+/g, ' ').replace(/\*/g, '').trim();
}

export function escapeCss(value: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(value);
  }
  return value.replace(/["\\]/g, '\\$&');
}

export function resolveFieldLabel(el: HTMLElement, root: SearchRoot): string {
  // 1. aria-label
  const ariaLabel = el.getAttribute('aria-label');
  if (ariaLabel?.trim()) return cleanText(ariaLabel);

  // 2. aria-labelledby
  const labelledBy = el.getAttribute('aria-labelledby');
  if (labelledBy) {
    const parts = labelledBy
      .split(/\s+/)
      .map((id) => root.getElementById?.(id)?.textContent || document.getElementById(id)?.textContent)
      .filter(Boolean) as string[];
    if (parts.length > 0) return cleanText(parts.join(' '));
  }

  // 3. Explicit <label for="...">
  const id = el.getAttribute('id');
  if (id) {
    const escapedId = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(id) : id.replace(/"/g, '\\"');
    const explicitLabel =
      root.querySelector(`label[for="${escapedId}"]`) ||
      document.querySelector(`label[for="${escapedId}"]`);
    if (explicitLabel?.textContent?.trim()) {
      return cleanText(explicitLabel.textContent);
    }
  }

  // 4. Wrapping <label>
  const wrappingLabel = el.closest('label');
  if (wrappingLabel) {
    const clone = wrappingLabel.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('input, select, textarea').forEach((child) => child.remove());
    if (clone.textContent?.trim()) {
      return cleanText(clone.textContent);
    }
  }

  // 5. Common ATS field container label (including Indeed Mosaic .ia-Questions-item)
  const fieldContainer = el.closest(
    '.field, .form-group, .form-field, [data-automation-id], .application-question, .question, .ia-Questions-item, [class*="Question" i], [role="group"]',
  );
  if (fieldContainer) {
    const candidateLabel = fieldContainer.querySelector(
      'label, .label, .field-label, legend, [data-qa="label"], [id*="question-label" i], [class*="Questions-item-label" i]',
    );
    if (candidateLabel && !candidateLabel.contains(el) && candidateLabel.textContent?.trim()) {
      return cleanText(candidateLabel.textContent);
    }
  }

  // 6. Preceding sibling label or text
  let prev = el.previousElementSibling;
  while (prev) {
    if (prev.tagName === 'LABEL' || prev.tagName === 'SPAN' || prev.tagName === 'DIV' || prev.tagName === 'P') {
      const txt = cleanText(prev.textContent);
      if (txt && txt.length < 150) return txt;
    }
    prev = prev.previousElementSibling;
  }

  // 7. Placeholder or title or name fallback
  const placeholder = el.getAttribute('placeholder');
  if (placeholder?.trim()) return cleanText(placeholder);

  const title = el.getAttribute('title');
  if (title?.trim()) return cleanText(title);

  const name = el.getAttribute('name');
  if (name?.trim()) return cleanText(name.replace(/[_-]+/g, ' '));

  return '';
}

export function resolveFieldSection(el: HTMLElement): string {
  const fieldset = el.closest('fieldset');
  if (fieldset) {
    const legend = fieldset.querySelector('legend');
    if (legend?.textContent?.trim()) return cleanText(legend.textContent);
  }

  const section = el.closest('section, [role="region"], .application-section, .form-section');
  if (section) {
    const heading = section.querySelector('h1, h2, h3, h4, .section-title');
    if (heading?.textContent?.trim()) return cleanText(heading.textContent);
  }

  return '';
}

export function extractSurroundingText(el: HTMLElement): string {
  const container = el.closest('.field, .form-group, .form-field, li, tr, div') ?? el.parentElement;
  if (!container) return '';
  return cleanText(container.textContent).slice(0, 240);
}

export function extractSelectOptions(select: HTMLSelectElement): FieldOption[] {
  return Array.from(select.options)
    .filter((opt) => opt.value !== '' || opt.textContent?.trim())
    .map((opt) => ({
      value: opt.value,
      label: cleanText(opt.textContent),
    }));
}
