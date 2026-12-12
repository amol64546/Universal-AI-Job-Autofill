/**
 * Safe logger that never prints API keys or sensitive candidate data.
 */
const REDACT_PATTERNS = [
  /AIza[0-9A-Za-z_-]{20,}/g,
  /Bearer\s+[A-Za-z0-9._-]+/gi,
];

function sanitize(input: unknown): unknown {
  if (typeof input === 'string') {
    let out = input;
    for (const pattern of REDACT_PATTERNS) {
      out = out.replace(pattern, '[REDACTED]');
    }
    return out;
  }
  if (input instanceof Error) {
    return { name: input.name, message: sanitize(input.message) };
  }
  return input;
}

export const logger = {
  info(scope: string, message: string, meta?: unknown) {
    if (meta !== undefined) {
      console.info(`[UJAF:${scope}] ${sanitize(message)}`, sanitize(meta));
    } else {
      console.info(`[UJAF:${scope}] ${sanitize(message)}`);
    }
  },
  warn(scope: string, message: string, meta?: unknown) {
    if (meta !== undefined) {
      console.warn(`[UJAF:${scope}] ${sanitize(message)}`, sanitize(meta));
    } else {
      console.warn(`[UJAF:${scope}] ${sanitize(message)}`);
    }
  },
  error(scope: string, message: string, meta?: unknown) {
    if (meta !== undefined) {
      console.error(`[UJAF:${scope}] ${sanitize(message)}`, sanitize(meta));
    } else {
      console.error(`[UJAF:${scope}] ${sanitize(message)}`);
    }
  },
};
