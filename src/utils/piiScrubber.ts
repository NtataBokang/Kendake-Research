export interface PiiScrubResult {
  sanitized: string;
  redactedCount: number;
}

const EMAIL_REGEX = /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g;
const URL_REGEX = /\bhttps?:\/\/[^\s"'<>]+/gi;
const SA_ID_REGEX = /\b\d{13}\b/g;
const PHONE_REGEX =
  /(?:\+?\d{1,3}[\s.-]?)?(?:\(0?\d{2,3}\)|0\d{2})[\s.-]?\d{3}[\s.-]?\d{4}\b|\+\d{1,3}[\s.-]?\d{2,4}[\s.-]?\d{3,4}[\s.-]?\d{3,4}\b/g;

export function scrubPiiText(input: string): PiiScrubResult {
  if (!input || typeof input !== 'string') {
    return { sanitized: '', redactedCount: 0 };
  }

  let redactedCount = 0;
  let output = input;

  output = output.replace(EMAIL_REGEX, () => {
    redactedCount += 1;
    return '[REDACTED_EMAIL]';
  });

  output = output.replace(URL_REGEX, () => {
    redactedCount += 1;
    return '[REDACTED_URL]';
  });

  output = output.replace(SA_ID_REGEX, () => {
    redactedCount += 1;
    return '[REDACTED_ID]';
  });

  output = output.replace(PHONE_REGEX, () => {
    redactedCount += 1;
    return '[REDACTED_PHONE]';
  });

  return { sanitized: output, redactedCount };
}

export function scrubText(input: string): string {
  return scrubPiiText(input).sanitized;
}
