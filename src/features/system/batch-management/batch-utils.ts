import i18n from '@/lib/i18n';
// Display / validation helpers of Batch Management (VPA09040401, P01, P02).

export const getBatchBreadcrumb = () => [
  i18n.t('system.systemOperationManagement'),
  i18n.t('system.systemManagement'),
  i18n.t('system.batchManagement'),
];

/** Job name of the exchange rate sync batch (Exchange Rate [View All History]). */
export const EXCHANGE_RATE_SYNC_JOB = 'exchange-rate-sync';

/** Maps BTCH_STTS to the ResultBadge values (COMPLETED → SUCCESS). */
export function toResult(status?: string | null): string | undefined {
  if (!status) return undefined;
  return status.toUpperCase() === 'COMPLETED' ? 'SUCCESS' : status;
}

/** Cron input: at most 20 characters. */
export const CRON_MAX_LENGTH = 20;

/** Characters a Cron value may contain: digits, `*`, `/` and spaces. */
const CRON_DISALLOWED = /[^0-9*/ ]/g;

/** Drops every character that may not be entered in the Cron field (typed or pasted). */
export function toCronInput(value: string): string {
  return value.replace(CRON_DISALLOWED, '').slice(0, CRON_MAX_LENGTH);
}

/** Cron value: at most 6 space-separated fields. */
export const CRON_MAX_FIELDS = 6;

/**
 * Cron value, E03 otherwise: at most 20 characters, only digits / `*` / `/` / spaces, and at most 6
 * space-separated fields (`5 4 * * *` and `1 1 1 1 * *` are valid, `1 1 1 1 * * *` is not).
 * The server re-checks (BAT004).
 */
export function isValidCron(value: string): boolean {
  const cron = value.trim();
  if (cron.length === 0 || cron.length > CRON_MAX_LENGTH || /[^0-9*/ ]/.test(cron)) return false;
  return cron.split(/ +/).length <= CRON_MAX_FIELDS;
}
