import type {
  ApplicationTarget,
  SaveTradeApplicationRequest,
  TradeApplicationDetail,
  TradeDocument,
  TradeDocumentCheck,
} from '@/api/trade/trade-api';
import type { NplTarget } from '../_shared/TradeLookupPopups';
import type { NplDetail, NplLotDetail, NplLotNpl } from '@/api/npl/npl-api';
import { formatMoney, totalPrincipal } from '@/features/npl/npl-management/npl-utils';
import { codeLabel } from '@/lib/i18n/code-label';

// Pure logic of the Register/Edit popup (VPA050102P01): what a save sends, and the linked NPLs shown.

export type ContractKind = 'MDT' | 'BASE_ANX';
export type SaleCurrency = 'VND' | 'USD';

/** The row picked in the NPL Search popup, as the popup keeps it until [Register]. */
export function targetOf(row: ApplicationTarget): NplTarget {
  const label = [row.trgtCd, row.trgtNm].filter(Boolean).join(' · ');
  return row.trgtTypeCd === 'LOT'
    ? { type: 'lot', bndLotId: row.bndLotId ?? '', label }
    : { type: 'npl', bndCd: row.bndCd ?? '', label };
}

// ── Document check ───────────────────────────────────────────────────────────

export interface DocumentDecision {
  complete: boolean;
  missingNote?: string;
  documents: TradeDocumentCheck[];
}

export const isRequiredDocument = (doc: Pick<TradeDocument, 'reqYn'>) => doc.reqYn !== 'N';

/**
 * Received Documents of the design, in its order (DSPSL_RQRD_DCMNT_CD): signed request, legal, credit, collateral and
 * related documents. Fixed here instead of read from the common codes.
 */
const SALE_DOCUMENTS = ['APLY_FORM', 'LGL_DOC', 'CRDT_DOC', 'CLTR_DOC', 'RLT_DOC'] as const;

/**
 * The checklist shown, with what the application has stored. Where nothing is stored yet, Collateral Documents are
 * required only when there is collateral and Related Documents never.
 */
export function saleDocuments(
  stored: TradeDocument[] = [],
  hasCollateral = false,
): (TradeDocument & { docTypCd: string })[] {
  return SALE_DOCUMENTS.map((docTypCd) => {
    const saved = stored.find((doc) => doc.docTypCd === docTypCd);
    const optional = docTypCd === 'RLT_DOC' || (docTypCd === 'CLTR_DOC' && !hasCollateral);
    return {
      docTypCd,
      docTypNm: codeLabel('trade.saleApplication.checklist', docTypCd),
      reqYn: saved?.reqYn ?? (optional ? 'N' : 'Y'),
      rcvYn: saved?.rcvYn ?? 'N',
    };
  });
}

export const isDocumentsComplete = (documents: TradeDocument[], received: ReadonlySet<string>) => {
  const required = documents.filter(isRequiredDocument);
  return required.length > 0 && required.every((doc) => received.has(doc.docTypCd ?? ''));
};

/**
 * What [Save] does with the document check: every required document received → complete (Documents Complete);
 * a supplement request → incomplete (Additional Information Required); otherwise the status stays.
 * `unsaved`: the server stores checks only with one of these two results, so the others would be lost.
 */
export function decideDocuments(
  documents: TradeDocument[],
  received: ReadonlySet<string>,
  note: string,
  storedNote = '',
): { decision: DocumentDecision | null; unsaved: boolean } {
  const missingNote = note.trim();
  const checksChanged = documents.some(
    (doc) => received.has(doc.docTypCd ?? '') !== (doc.rcvYn === 'Y'),
  );
  const checks = documents.flatMap((doc): TradeDocumentCheck[] =>
    doc.docTypCd ? [{ docTypCd: doc.docTypCd, rcvYn: received.has(doc.docTypCd) ? 'Y' : 'N' }] : [],
  );
  if (isDocumentsComplete(documents, received)) {
    return {
      decision: checksChanged ? { complete: true, documents: checks } : null,
      unsaved: false,
    };
  }
  const changed = checksChanged || missingNote !== storedNote.trim();
  if (!changed) return { decision: null, unsaved: false };
  if (!missingNote) return { decision: null, unsaved: true };
  return { decision: { complete: false, missingNote, documents: checks }, unsaved: false };
}

// ── Edit body ────────────────────────────────────────────────────────────────

export interface SaleFormValues {
  ctrtKndCd: ContractKind;
  baseCtrtNo: string;
  crncCd: SaleCurrency;
  /** Plain number as text, '' = empty. */
  price: string;
  approverEmpNo?: string;
  scanFileId?: string;
}

/** Fields that differ from the stored application; the server keeps the ones left out. */
export function changedSaleFields(
  stored: TradeApplicationDetail,
  values: SaleFormValues,
): SaveTradeApplicationRequest {
  const body: SaveTradeApplicationRequest = {};
  const base = values.baseCtrtNo.trim();
  if (
    values.ctrtKndCd !== (stored.ctrtKndCd ?? 'MDT') ||
    (values.ctrtKndCd === 'BASE_ANX' && base !== (stored.baseCtrtNo ?? stored.baseCtrtCd ?? ''))
  ) {
    body.ctrtKndCd = values.ctrtKndCd;
    if (values.ctrtKndCd === 'BASE_ANX') body.baseCtrtNo = base;
  }
  if (values.crncCd !== (stored.crncCd ?? 'VND')) body.crncCd = values.crncCd;
  if (values.price !== '' && Number(values.price) !== stored.prpDsplPrc) {
    body.prpDsplPrc = Number(values.price);
  }
  if (values.approverEmpNo && values.approverEmpNo !== stored.approverEmpNo) {
    body.approverEmpNo = values.approverEmpNo;
  }
  if (values.scanFileId && values.scanFileId !== stored.esntlDcmntScnFile) {
    body.scanFileId = values.scanFileId;
  }
  return body;
}

/** Typed amount shown with separators, keeping a decimal part still being typed. */
export function formatTypedMoney(text: string, currency: SaleCurrency): string {
  if (text === '') return '';
  if (currency === 'VND') return formatMoney(text, 'VND');
  const [whole, decimals] = text.split('.');
  return `${Number(whole).toLocaleString('en-US')}${decimals === undefined ? '' : `.${decimals}`}`;
}

// ── Linked NPLs ──────────────────────────────────────────────────────────────

export interface LinkedCollateral {
  code?: string;
  name?: string;
  category?: string;
  appraisedValue?: number;
  currency?: string;
  legalStatusCd?: string;
  /** Free text of the legal status "Other". */
  legalStatusText?: string;
}

export interface LinkedNpl {
  code: string;
  name?: string;
  debtor?: string;
  branch?: string;
  principal?: number;
  currency?: string;
  overdueInterest?: number;
  listed?: boolean;
  collateralCount: number;
  /** Empty for the NPLs of a LOT picked on registration: only their number is known. */
  collaterals: LinkedCollateral[];
}

export interface LinkedTarget {
  lot?: { code: string; name?: string };
  /** Outstanding principal of the NPL or the LOT; undefined when unknown. */
  principal?: number;
  currency?: string;
  npls: LinkedNpl[];
}

const sumPrincipal = (npls: LinkedNpl[]) =>
  npls.length > 0 && npls.every((npl) => npl.principal !== undefined)
    ? npls.reduce((sum, npl) => sum + (npl.principal ?? 0), 0)
    : undefined;

/** NPLs of a stored application. */
export function linkedFromApplication(detail: TradeApplicationDetail): LinkedTarget | null {
  const npls = (detail.npls ?? []).map((npl): LinkedNpl => {
    const collaterals = npl.collaterals ?? [];
    return {
      code: npl.bndCd ?? '-',
      name: npl.bndNm,
      debtor: npl.dbtrNm || npl.dbtrCd,
      branch: npl.crdtrBrnchNm || npl.crdtrNm,
      principal: npl.prnBlnc ?? undefined,
      currency: npl.crncCd,
      overdueInterest: npl.ovdIntAmt ?? undefined,
      listed: npl.expsrYn === 'Y',
      collateralCount: collaterals.length,
      collaterals: collaterals.map((c) => ({
        code: c.cltrAstCd,
        name: c.cltrAstNm,
        category: c.cltrAstLclsfCd
          ? codeLabel('trade.collateralCategories', c.cltrAstLclsfCd)
          : undefined,
        appraisedValue: c.rcntCltrWrthAmt ?? undefined,
        currency: c.crncCd,
        legalStatusCd: c.cltrAstLglSttsCd,
        legalStatusText: c.cltrAstLglSttsEtcCn,
      })),
    };
  });
  if (npls.length === 0) return null;
  const isLot = detail.bndLotYn === 'Y' || !!detail.bndLotId;
  return {
    lot: isLot
      ? {
          code: detail.lot?.bndLotNo || detail.bndLotId || '-',
          name: detail.lot?.bndLotNm ?? detail.bndLotNm,
        }
      : undefined,
    principal: sumPrincipal(npls),
    currency: npls[0].currency,
    npls,
  };
}

/** Picked NPL / LOT whose details could not be read: the server still checks the price on registration. */
export const linkedFromPick = (target: NplTarget): LinkedTarget =>
  target.type === 'lot'
    ? { lot: { code: target.bndLotId, name: target.label }, npls: [] }
    : { npls: [{ code: target.bndCd, name: target.label, collateralCount: 0, collaterals: [] }] };

export function linkedFromNpl(npl: NplDetail): LinkedTarget {
  const creditor = npl.creditors?.[0];
  const principal = npl.prnBlnc ?? totalPrincipal(npl);
  const collaterals = npl.collaterals ?? [];
  return {
    principal,
    currency: npl.crncCd,
    npls: [
      {
        code: npl.bndCd,
        name: npl.bndNm,
        debtor: npl.debtors?.[0]?.dbtrCd ?? npl.rprsDbtrCd,
        branch: creditor?.fnstBrnchNm ?? creditor?.fnstNm,
        principal,
        currency: npl.crncCd,
        overdueInterest: npl.ovdIntAmt ?? undefined,
        listed: npl.expsrYn === 'Y',
        collateralCount: collaterals.length,
        collaterals: collaterals.map((c) => ({
          code: c.cltrAstCd,
          name: c.cltrAstNm,
          appraisedValue: c.rcntCltrWrthAmt ?? undefined,
          currency: c.crncCd,
        })),
      },
    ],
  };
}

export function linkedFromLot(lot: NplLotDetail, lotNpls: NplLotNpl[]): LinkedTarget {
  const npls = lotNpls.map((npl): LinkedNpl => ({
    code: npl.bndCd,
    name: npl.bndNm,
    debtor: npl.rprsDbtrCd,
    principal: npl.prnBlnc ?? undefined,
    currency: npl.crncCd,
    listed: npl.expsrSttsCd === 'ON',
    collateralCount: npl.cltrAstCnt ?? 0,
    collaterals: [],
  }));
  return {
    lot: { code: lot.bndLotNo || lot.bndLotId, name: lot.bndLotNm },
    principal: lot.prnBlncSum ?? sumPrincipal(npls),
    currency: lot.crncCd ?? npls[0]?.currency,
    npls,
  };
}
