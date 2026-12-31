import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import type { PageQuery } from '@/api/common/api-utils';
import type {
  BrokerageContract,
  BrokerageContractRow,
  BrokerageContractSearch,
  BrokerageKind,
  BrokerageMember,
  DocumentCode,
  ProgressCode,
} from '@/api/trade/brokerage-contract-api';
import type { StatusBadgeColor } from '@/components/common/badge/StatusBadge';
import type { ContractApprovalHistory } from '@/api/trade/trade-contract-api';
import { dateText, dmyText, memberTypeText, moneyText, text } from './application-display';

// Texts, states and search conditions of the brokerage contract screens (VPA050201xx purchase, VPA050202xx
// sale). Read at call time, so a component that calls `useTranslation()` follows the language.

export const bc = (key: string, options?: Record<string, unknown>) =>
  text(`trade.brokerageContract.${key}`, options);

// ── Codes ────────────────────────────────────────────────────────────────────

export const PROGRESS = {
  DRAFTING: ['drafting', 'blue'],
  IN_PROGRESS: ['inProgress', 'blue'],
  SALE_COMPLETED: ['saleCompleted', 'orange'],
  BROKERAGE_COMPLETED: ['brokerageCompleted', 'navy'],
  DISCONTINUED: ['discontinued', 'red'],
} as const satisfies Record<ProgressCode, readonly [string, StatusBadgeColor]>;

export const PROGRESS_CODES = Object.keys(PROGRESS) as ProgressCode[];

export const progressText = (code: ProgressCode) => bc(`progress.${PROGRESS[code][0]}`);

/** Document filter options, in the order of the design. */
export const DOCUMENTS: Record<BrokerageKind, DocumentCode[]> = {
  purchase: ['DRAFT_CONTRACT', 'FINAL_CONTRACT', 'SALE_RESULT', 'FEE', 'TERMINATION'],
  sale: [
    'DRAFT_CONTRACT',
    'FINAL_CONTRACT',
    'SALE_RESULT',
    'EXTENSION_ANNEX',
    'FEE',
    'TERMINATION',
  ],
};

export const documentText = (code?: DocumentCode | null) => (code ? bc(`documents.${code}`) : '-');

const STATE_COLORS: Record<string, StatusBadgeColor> = {
  NOT_STARTED: 'gray',
  IN_PROGRESS: 'gray',
  IN_APPROVAL: 'gray',
  AWAITING_SIGNATURE: 'gray',
  UNPAID: 'orange',
  REJECTED: 'red',
  APPROVED: 'green',
  COMPLETED: 'green',
  PAID: 'green',
  // Sale: a contract without a fee skips the payment step.
  SKIPPED: 'gray',
  // Consulting: an additional consultation the member asked for.
  RECEIVED: 'orange',
};

/** Badge of a document state; null for a code the design does not know. */
export const documentState = (code?: string | null) =>
  code && STATE_COLORS[code]
    ? { code, color: STATE_COLORS[code], text: bc(`states.${code}`) }
    : null;

const ACTIONS = [
  'DRAFT',
  'REQUEST_APPROVAL',
  'UPLOAD_EXECUTED_COPY',
  'REGISTER_SALE_RESULT',
  'PAID',
  'TERMINATION_CONFIRMATION',
];

/** Label of the list action button; null when the row has none. */
export function actionText(row: Pick<BrokerageContractRow, 'actionCd' | 'documentCd'>) {
  if (!row.actionCd || !ACTIONS.includes(row.actionCd)) return null;
  // Writing the extension annex is named after the document.
  if (row.documentCd === 'EXTENSION_ANNEX' && row.actionCd === 'DRAFT')
    return bc('documents.EXTENSION_ANNEX');
  return bc(`actions.${row.actionCd}`);
}

export const isMasterAnnex = (ctrtSeCd?: string) => ctrtSeCd === 'CTRT_DBAS_ANX';

export const contractTypeText = (ctrtSeCd?: string) =>
  bc(isMasterAnnex(ctrtSeCd) ? 'types.masterAnnex' : 'types.brokerage');

export const priceLabel = (kind: BrokerageKind) =>
  bc(kind === 'sale' ? 'askingPrice' : 'desiredPurchasePrice');

// ── List search ──────────────────────────────────────────────────────────────

/** '' = all except Discontinued. */
export type ProgressFilter = '' | 'ALL' | ProgressCode;

export interface ContractFilter {
  period: [Dayjs | null, Dayjs | null] | null;
  progress: ProgressFilter;
  document: DocumentCode | '';
  member: string;
  staff: string;
  keyword: string;
}

export const CONTRACT_DEFAULT_SORT = { sortBy: 'ctrtCrtDt', sortDirection: 'DESC' } as const;

/** Contracts of the last month, every status except Discontinued, every document. */
export function createContractFilter(now: Dayjs = dayjs()): ContractFilter {
  const today = now.startOf('day');
  return {
    period: [today.subtract(1, 'month'), today],
    progress: '',
    document: '',
    member: '',
    staff: '',
    keyword: '',
  };
}

export function toContractSearch(filter: ContractFilter): BrokerageContractSearch {
  const progressCds =
    filter.progress === ''
      ? PROGRESS_CODES.filter((code) => code !== 'DISCONTINUED')
      : filter.progress === 'ALL'
        ? undefined
        : [filter.progress];
  return {
    progressCds,
    documentCd: filter.document || undefined,
    mbrNo: filter.member.trim() || undefined,
    tkcgEmpNm: filter.staff.trim() || undefined,
    keyword: filter.keyword.trim() || undefined,
    ctrtFromDt: filter.period?.[0]?.format('YYYY-MM-DD'),
    ctrtToDt: filter.period?.[1]?.format('YYYY-MM-DD'),
  };
}

/** The state and the action of a row follow from its current document: the server sorts by that. */
export const toContractSort = (sort?: Pick<PageQuery, 'sortBy' | 'sortDirection'>) =>
  sort?.sortBy === 'documentStatusCd' || sort?.sortBy === 'actionCd'
    ? { ...sort, sortBy: 'documentCd' }
    : sort;

// ── Dates and amounts ────────────────────────────────────────────────────────

/** "D-25" / "D+3" of a running contract; null when completed, discontinued or without an end date. */
export function remainingBadge(row: {
  remainingDays?: number | null;
  progressLabelCd?: ProgressCode;
}): { text: string; color: StatusBadgeColor } | null {
  const days = row.remainingDays;
  if (
    days == null ||
    row.progressLabelCd === 'BROKERAGE_COMPLETED' ||
    row.progressLabelCd === 'DISCONTINUED'
  )
    return null;
  return {
    text: days < 0 ? `D+${-days}` : `D-${days}`,
    color: days <= 30 ? 'orange' : 'gray',
  };
}

/** Contract Period of the summary: dates after execution, the rule before it. */
export function periodText(kind: BrokerageKind, d: BrokerageContract) {
  if (isMasterAnnex(d.ctrtSeCd)) return '-';
  const from = d.ctrtBgngDmy ? dmyText(d.ctrtBgngDmy) : bc('period.executionDate');
  if (kind === 'purchase') return `${from} ~ ${bc('period.untilSettlement')}`;
  const to = d.ctrtEndDmy ? dmyText(d.ctrtEndDmy) : bc('period.oneYear');
  return `${from} ~ ${to}`;
}

/** Contract Period row of the draft. */
export const periodRuleText = (kind: BrokerageKind) =>
  bc(kind === 'sale' ? 'period.oneYearFromExecution' : 'period.fromExecution');

/** "extended once" / "extended 2 times". */
export const extendedText = (count: number) =>
  count === 1 ? bc('extendedOnce') : bc('extendedTimes', { count });

/** The amount of the summary card and what it is. */
export function summaryPrice(kind: BrokerageKind, d: BrokerageContract) {
  const registered = d.purchasePriceLabelCd === 'FINAL' || d.rltrPrc != null;
  const amount = d.purchasePrice ?? (registered ? d.rltrPrc : d.prpPrc);
  const label = registered ? bc('finalPrice') : priceLabel(kind);
  const note =
    !registered && d.extensionCount ? `${label} (${extendedText(d.extensionCount)})` : label;
  return { value: moneyText(amount, d.crncCd), note };
}

// ── Counterparty and targets ─────────────────────────────────────────────────

const address = (value?: BrokerageMember['currentAddress']) =>
  value ? [value.daddr, value.distNm, value.mctpvNm].filter(Boolean).join(', ') : '';

export const isOrganization = (member?: BrokerageMember) =>
  !!member && (member.mbrTypeCd === 'O' || !!member.corporate?.headOfficeAddress);

export const representativeOf = (member?: BrokerageMember) =>
  member?.legalRepresentative?.fullNm || member?.rprsvNm || '';

/** The head office of an organization, the current address of a person. */
export const memberAddress = (member?: BrokerageMember) =>
  address(
    isOrganization(member)
      ? (member?.corporate?.headOfficeAddress ?? member?.currentAddress)
      : (member?.currentAddress ?? member?.permanentAddress),
  );

/** Second line of the Counterparty card: the representative (sale) or the member type. */
export function counterpartyNote(kind: BrokerageKind, member?: BrokerageMember) {
  if (!member) return '';
  const representative = representativeOf(member);
  if (kind === 'sale' && representative) return bc('representativeName', { name: representative });
  return memberTypeText(member.mbrTypeCd);
}

/** An organization is named by its own name, a person by the member name. */
export const counterpartyName = (
  d: Pick<BrokerageContract, 'mbrNm' | 'companyNm'>,
  member?: BrokerageMember,
) => (member?.mbrTypeCd === 'O' && member.orgnzNm) || d.mbrNm || d.companyNm || '-';

/**
 * Parts of the Counterparty row after the name and member code: representative (organization) or ID, the address
 * and the phone (individual; `withPhone` adds an organization's too).
 */
export function counterpartyParts(member?: BrokerageMember, withPhone = false): string[] {
  if (!member) return [];
  const organization = isOrganization(member);
  const representative = representativeOf(member);
  const identity = [member.identity?.uiiSeNm, member.identity?.uiiNo].filter(Boolean).join(' ');
  return [
    organization ? representative && bc('representativeName', { name: representative }) : identity,
    memberAddress(member),
    organization && !withPhone ? '' : member.telno,
  ].filter((part): part is string => !!part);
}

/** "KN20260087 / CL-S-030", one line per target NPL (sale: "… / Collateral CL-S-030"). */
export function targetLines(kind: BrokerageKind, d: BrokerageContract): string[] {
  return (d.npls ?? []).map((npl) => {
    const code = npl.bndCd || npl.bndLotNo || '';
    const collaterals = (npl.collaterals ?? [])
      .map((item) => item.cltrAstCd)
      .filter(Boolean)
      .join(', ');
    if (!collaterals) return code || '-';
    return `${code} / ${kind === 'sale' ? `${bc('collateral')} ${collaterals}` : collaterals}`;
  });
}

// ── Steps and documents ──────────────────────────────────────────────────────

/** A step is named after the progress status the contract has in it. */
export const CONTRACT_STEPS = [
  'DRAFTING',
  'IN_PROGRESS',
  'SALE_COMPLETED',
  'BROKERAGE_COMPLETED',
] as const satisfies readonly ProgressCode[];

/** Where the documents of a contract of any service stand. */
export interface DocumentProgress {
  documentCd?: string | null;
  documentStatusCd?: string | null;
  sgnRqstDt?: string;
  executedCopy?: unknown;
}

/** Index (0–3) of the step the contract is at. */
export const currentStepIndex = (d: { currentStep?: number }) =>
  Math.min(Math.max(d.currentStep ?? 1, 1), 4) - 1;

/** The draft was approved: the customer was asked to sign, or a later document is the current one. */
export const isDraftApproved = (d: DocumentProgress) =>
  !!d.sgnRqstDt ||
  !!d.executedCopy ||
  (d.documentCd !== 'DRAFT_CONTRACT' && d.documentCd !== 'TERMINATION');

export function draftState(d: DocumentProgress): string {
  if (d.documentCd === 'DRAFT_CONTRACT') return d.documentStatusCd || 'NOT_STARTED';
  return isDraftApproved(d) ? 'APPROVED' : 'NOT_STARTED';
}

export function finalState(
  d: DocumentProgress,
): 'NOT_STARTED' | 'AWAITING_SIGNATURE' | 'COMPLETED' {
  if (d.executedCopy) return 'COMPLETED';
  return d.documentCd !== 'DRAFT_CONTRACT' && (d.documentCd === 'FINAL_CONTRACT' || d.sgnRqstDt)
    ? 'AWAITING_SIGNATURE'
    : 'NOT_STARTED';
}

// ── Approval history ─────────────────────────────────────────────────────────

const ordinalKey = (round: number) => {
  if (round % 100 >= 11 && round % 100 <= 13) return 'other';
  return ['other', 'first', 'second', 'third'][round % 10] ?? 'other';
};

/** Sessions of one document (draft `_CTRT`, termination), oldest first. */
export function approvalRounds(histories: ContractApprovalHistory[], processCd: string) {
  const rounds = histories.filter((item) => item.atrzProcCd === processCd);
  return rounds.sort((a, b) => (a.requestedAt ?? '').localeCompare(b.requestedAt ?? ''));
}

/** "1st", "2nd", … */
export const roundText = (round: number) => bc(`approval.round.${ordinalKey(round)}`, { round });

/**
 * "1st / Staff in Charge X / Approver Y / In Approval (requested 10-09-2026)". A rejection reason closes the line
 * unless the screen shows it on its own row (`withComment` false). `dateOnly`: an approval shows its date without
 * the "Approval Date" label.
 */
export function approvalRoundText(
  item: ContractApprovalHistory,
  index: number,
  staff?: string,
  withComment = true,
  dateOnly = false,
) {
  const approvedOn = dateText(item.decidedAt);
  const status =
    item.atrzSttsCd === 'COMPLETED'
      ? [bc('states.APPROVED'), dateOnly ? approvedOn : bc('approval.date', { date: approvedOn })]
      : item.atrzSttsCd === 'REJECTED'
        ? [bc('states.REJECTED'), bc('approval.date', { date: dateText(item.decidedAt) })]
        : [
            `${bc('states.IN_APPROVAL')} (${bc('approval.requested', { date: dateText(item.requestedAt) })})`,
          ];
  return [
    roundText(index + 1),
    bc('approval.staff', { name: staff || '-' }),
    bc('approval.approver', { name: item.approverEmpNm || '-' }),
    ...status,
    withComment && item.atrzSttsCd === 'REJECTED' && item.comment,
  ]
    .filter(Boolean)
    .join(' / ');
}

/** The line of a round not requested yet. */
export const draftingRoundText = (staff?: string, approver?: string, round = 1) =>
  [
    roundText(round),
    bc('approval.staff', { name: staff || '-' }),
    bc('approval.approver', { name: approver || '-' }),
    bc('states.IN_PROGRESS'),
    bc('approval.date', { date: '-' }),
  ].join(' / ');

/**
 * Approval History of a screen that closes each line with a status badge: "1st / Staff in Charge X / Approver Y /
 * Approval Date Z" and the state to show after it. `drafting` is the line before the first request.
 */
export function taggedRounds(
  rounds: ContractApprovalHistory[],
  staff: string | undefined,
  drafting: { approver?: string; state: 'NOT_STARTED' | 'IN_PROGRESS' },
) {
  const line = (round: number, approver: string | undefined, date: string) =>
    [
      roundText(round),
      bc('approval.staff', { name: staff || '-' }),
      bc('approval.approver', { name: approver || '-' }),
      bc('approval.date', { date }),
    ].join(' / ');

  if (rounds.length === 0)
    return [{ key: 'drafting', text: line(1, drafting.approver, '-'), state: drafting.state }];
  return rounds.map((item, index) => {
    const state =
      item.atrzSttsCd === 'COMPLETED'
        ? 'APPROVED'
        : item.atrzSttsCd === 'REJECTED'
          ? 'REJECTED'
          : 'IN_APPROVAL';
    const waiting = state === 'IN_APPROVAL';
    const text = line(index + 1, item.approverEmpNm, waiting ? '-' : dateText(item.decidedAt));
    return {
      key: String(item.atrzHstryId),
      text: waiting
        ? `${text} (${bc('approval.requested', { date: dateText(item.requestedAt) })})`
        : text,
      state,
    };
  });
}

/**
 * Approval History lines of a screen that shows the rejection reason on its own row. `redrafting` (purchase, design
 * 5029:172841): after a rejection the rejected round is left to that row and the next one is listed instead.
 */
export function historyLines(
  rounds: ContractApprovalHistory[],
  staff?: string,
  redrafting = false,
  dateOnly = false,
) {
  const next = redrafting && rounds.at(-1)?.atrzSttsCd === 'REJECTED';
  const lines = (next ? rounds.slice(0, -1) : rounds).map((item, index) =>
    approvalRoundText(item, index, staff, false, dateOnly),
  );
  if (next) lines.push(draftingRoundText(staff, undefined, rounds.length + 1));
  return lines;
}
