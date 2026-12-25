import { formatDateTime } from '@/utils/date-format';

// Approval documents of the Approval Management list (VPA10000001): which process codes the screen shows, under
// which Business Type, and how its names and dates are printed.

export const BUSINESS_TYPES = [
  'member',
  'npl',
  'purchase',
  'sale',
  'consulting',
  'auction',
] as const;
export type BusinessType = (typeof BUSINESS_TYPES)[number];

export type DocumentType =
  | 'memberDeletion'
  | 'memberRestoration'
  | 'nplDeletion'
  | 'collateralDeletion'
  | 'applicationReceipt'
  | 'draftContract'
  | 'extensionAnnex'
  | 'draftTermination'
  | 'consultingReport'
  | 'auctionNotice';

export interface ApprovalDocument {
  business: BusinessType;
  document: DocumentType;
}

const of = (business: BusinessType, document: DocumentType): ApprovalDocument => ({
  business,
  document,
});

/**
 * System approvals only: wet-ink approvals (`_SIGN`, `_END_SIGN`: final contracts, signed annexes, final
 * termination confirmations) and member sign-up are not listed by the design.
 */
const DOCUMENTS: Record<string, ApprovalDocument> = {
  PROC_MBR_LOSS: of('member', 'memberDeletion'),
  PROC_MBR_RSTR: of('member', 'memberRestoration'),
  PROC_NPL_DEL: of('npl', 'nplDeletion'),
  PROC_CLTR_DEL: of('npl', 'collateralDeletion'),
  PROC_DSPSL_MDT_RCPT: of('sale', 'applicationReceipt'),
  PROC_DSPSL_MDT_CTRT: of('sale', 'draftContract'),
  PROC_DSPSL_MDT_ANX: of('sale', 'extensionAnnex'),
  PROC_DSPSL_MDT_END: of('sale', 'draftTermination'),
  PROC_PUR_MDT_RCPT: of('purchase', 'applicationReceipt'),
  PROC_PUR_MDT_CTRT: of('purchase', 'draftContract'),
  PROC_PUR_MDT_END: of('purchase', 'draftTermination'),
  PROC_CNSLT_RCPT: of('consulting', 'applicationReceipt'),
  PROC_CNSLT_CTRT: of('consulting', 'draftContract'),
  PROC_CNSLT_RPTP: of('consulting', 'consultingReport'),
  PROC_CNSLT_END: of('consulting', 'draftTermination'),
  PROC_AUCTN_PBANC: of('auction', 'auctionNotice'),
};

export const approvalDocumentOf = (atrzProcCd?: string | null): ApprovalDocument | undefined =>
  DOCUMENTS[(atrzProcCd ?? '').trim()];

/** Name masked in the list: `Nguyễn Văn Long` → `Ng*** Long`. */
export function maskListName(name?: string | null): string {
  const words = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '-';
  if (words.join(' ').includes('***')) return words.join(' ');
  const head = `${words[0].slice(0, 2)}***`;
  return words.length === 1 ? head : `${head} ${words[words.length - 1]}`;
}

/** Server date-time → `DD-MM-YYYY` in Vietnam time; `-` when empty. */
export const approvalDate = (value?: string | null) =>
  formatDateTime(value).split(' ')[0].replaceAll('/', '-');

/** Server date-time → `DD-MM-YYYY HH:mm` in Vietnam time; `-` when empty. */
export const dateTimeText = (value?: string | null) => formatDateTime(value).replaceAll('/', '-');

/** `1` → `1st`, `2` → `2nd`, `11` → `11th`. */
export function ordinal(n: number): string {
  const tens = n % 100;
  const suffix = tens > 10 && tens < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
  return `${n}${suffix}`;
}
