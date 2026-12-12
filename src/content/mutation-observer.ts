export type FormChangeCallback = () => void;

export class FormMutationObserver {
  private observer: MutationObserver | null = null;
  private timer: number | null = null;
  private readonly debounceMs: number;
  private readonly onFormChanged: FormChangeCallback;

  constructor(onFormChanged: FormChangeCallback, debounceMs = 450) {
    this.onFormChanged = onFormChanged;
    this.debounceMs = debounceMs;
  }

  start(target: Node = document.body): void {
    if (this.observer || !target) return;

    this.observer = new MutationObserver((mutations) => {
      let relevant = false;
      for (const m of mutations) {
        if (m.type === 'childList' && m.addedNodes.length > 0) {
          for (const node of Array.from(m.addedNodes)) {
            if (node instanceof HTMLElement) {
              if (
                node.matches('input, select, textarea, form, fieldset') ||
                node.querySelector('input, select, textarea')
              ) {
                relevant = true;
                break;
              }
            }
          }
        }
        if (relevant) break;
      }

      if (relevant) {
        this.scheduleNotify();
      }
    });

    this.observer.observe(target, {
      childList: true,
      subtree: true,
    });
  }

  private scheduleNotify(): void {
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
    }
    this.timer = window.setTimeout(() => {
      this.timer = null;
      this.onFormChanged();
    }, this.debounceMs);
  }

  stop(): void {
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
  }
}
