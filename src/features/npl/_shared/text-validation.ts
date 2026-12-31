import i18n from '@/lib/i18n';

const HTML_OR_SCRIPT =
  /<\/?[a-z!][^>]*>|<\s*script\b|javascript\s*:|vbscript\s*:|data\s*:\s*text\/html|\bon[a-z]+\s*=/i;

const PHONE_PATTERN = /^\+?\d{8,15}$/;
const PERSONAL_ID_PATTERN = /^(?:\d{9}|\d{12})$/;

export const hasHtmlOrScript = (value: string) => HTML_OR_SCRIPT.test(value);

/** Reject HTML tags, script payloads, and inline event handlers in free-text fields. */
export function safeTextError(value: string | undefined): string | undefined {
  if (!value) return undefined;
  return hasHtmlOrScript(value) ? i18n.t('messages.npl.validation.unsafeText') : undefined;
}

/** Phone number: digits only with optional leading +, 8–15 digits. */
export function phoneError(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  return PHONE_PATTERN.test(trimmed) ? undefined : i18n.t('messages.npl.validation.phone');
}

/** Personal ID / CCCD: 9 or 12 digits. */
export function personalIdError(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  return PERSONAL_ID_PATTERN.test(trimmed)
    ? undefined
    : i18n.t('messages.npl.validation.personalId');
}
