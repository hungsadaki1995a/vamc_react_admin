import { useState } from 'react';
import dayjs from 'dayjs';
import type {
  BrokerageContract,
  BrokerageKind,
  ContractKind,
  SaveContractDraftRequest,
  TerminationRequest,
} from '@/api/trade/brokerage-contract-api';
import { isSameQuery } from '@/utils/query-utils';
import { text } from './application-display';
import { bc } from './brokerage-contract-display';
import { toDraftForm, toDraftRequest, validateDraft } from './brokerage-contract-form';
import type { DraftErrors, DraftForm } from './brokerage-contract-form';
import { isoDate, terminationReasonCode } from './sale-contract-display';
import type { AnyContract } from './sale-contract-display';
import type { SaleResultInput } from './use-sale-contract';

// Form state of Edit, steps 2–4: the sale result and the termination confirmation (purchase and sale), and the
// annex of a sale contract. A form shows what the server holds until something is typed.

const required = (label: string) => text('messages.sys.fieldRequired', { label });
const isFilled = (errors: object) => Object.values(errors).some(Boolean);

// ── Extension annex ──────────────────────────────────────────────────────────

export interface AnnexForm {
  price: string;
  fee: DraftForm;
}

export type AnnexErrors = DraftErrors & { price?: string };

/**
 * No fee unless the annex says so; a fee uses the method of the original contract (fixed amount or rate of the
 * final price), a fixed one payable after the annex execution.
 */
function toAnnexForm(annex: BrokerageContract, parent: BrokerageContract): AnnexForm {
  const fee = toDraftForm(annex, 'EXEC');
  const original = parent.feeTerms;
  const notFixed = original?.feeYn === 'Y' ? original.feeUnfxYn === 'Y' : fee.notFixed;
  return {
    price: annex.prpPrc == null ? '' : String(annex.prpPrc),
    fee: {
      ...fee,
      feeYn: annex.feeTerms?.feeYn ?? 'N',
      notFixed,
      rate: fee.rate || (notFixed ? String(original?.feeRt ?? '') : ''),
      balanceTiming: notFixed ? 'SALE' : fee.balanceTiming,
    },
  };
}

/** A new annex has no fee item yet: it keeps the one, and the minimum, of the contract it extends. */
function withFeeItem(annex: BrokerageContract, parent: BrokerageContract): BrokerageContract {
  return {
    ...annex,
    feeTerms: {
      ...annex.feeTerms,
      feeMngId: annex.feeTerms?.feeMngId ?? parent.feeTerms?.feeMngId,
      minFeeAmt: annex.feeTerms?.minFeeAmt ?? parent.feeTerms?.minFeeAmt,
    },
  };
}

export function useAnnexForm(annex: BrokerageContract | undefined, parent: BrokerageContract) {
  const [typed, setTyped] = useState<{ id: string; values: AnnexForm } | null>(null);
  const [errors, setErrors] = useState<AnnexErrors>({});
  const stored = annex ? toAnnexForm(annex, parent) : null;
  const own = annex && typed?.id === annex.srvcCtrtCd ? typed.values : null;
  const values = own ?? stored;
  const source = annex && withFeeItem(annex, parent);

  return {
    /** The annex as its fee is read: with the fee item and minimum it falls back to. */
    source,
    values,
    errors,
    dirty: !!own && !isSameQuery(own, stored!),
    change: (next: AnnexForm) => {
      if (!annex) return;
      setTyped({ id: annex.srvcCtrtCd, values: next });
      setErrors({});
    },
    validate: () => {
      if (!source || !values) return false;
      const next: AnnexErrors = validateDraft(values.fee, source, false);
      if (!(Number(values.price) > 0)) next.price = required(bc('salePrice'));
      setErrors(next);
      return !isFilled(next);
    },
    /** Body of [Save]; the document number is left out so that the server keeps none. */
    body: (): SaveContractDraftRequest => {
      const request = toDraftRequest(values!.fee, source!);
      delete request.ctrDocNum;
      return { ...request, prpPrc: Number(values!.price) };
    },
  };
}

export type AnnexFormState = ReturnType<typeof useAnnexForm>;

// ── Sale result ──────────────────────────────────────────────────────────────

interface SaleValues {
  price: string;
  /** yyyy-MM-dd */
  date: string;
  /** yyyy-MM-dd; purchase only. */
  handover: string;
  buyer: string;
}

/** Final price and sale contract date of the purchase contract of the same NPL, '' without one. */
function purchaseValues(d: BrokerageContract) {
  const purchase = d.saleResult?.purchaseResult;
  return {
    price: purchase?.rltrPrc == null ? '' : String(purchase.rltrPrc),
    date: isoDate(purchase?.trdCnclsDt),
    /** A price in another currency is not proposed, and always differs. */
    sameCurrency: purchase?.crncCd === d.crncCd,
  };
}

export function useSaleResultForm(d: BrokerageContract, kind: BrokerageKind) {
  const result = d.saleResult;
  const bought = purchaseValues(d);
  const stored: SaleValues = {
    price: result?.rltrPrc == null ? '' : String(result.rltrPrc),
    date: isoDate(result?.trdCnclsDt),
    handover: isoDate(result?.dlvrCmptnDt),
    buyer: result?.buyerNm ?? '',
  };
  const [typed, setTyped] = useState<SaleValues | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Partial<Record<'price' | 'date' | 'handover', string>>>({});
  // A value not saved yet is proposed from the purchase contract; it is stored by [Save] or the registration.
  const initial: SaleValues = result?.registered
    ? stored
    : {
        ...stored,
        price: stored.price || (bought.sameCurrency ? bought.price : ''),
        date: stored.date || bought.date,
      };
  const values = typed ?? initial;

  return {
    values,
    file,
    errors,
    /** Values that are not those of the purchase contract: the registration warns, it does not refuse. */
    differs: {
      price:
        !!bought.price && (!bought.sameCurrency || Number(values.price) !== Number(bought.price)),
      date: !!bought.date && values.date !== bought.date,
    },
    dirty: !!file || !isSameQuery(values, stored),
    change: (patch: Partial<SaleValues>) => {
      setTyped({ ...values, ...patch });
      setErrors({});
    },
    choose: setFile,
    /** The required values of [Register Sale Result]. */
    validate: () => {
      const next = {
        price: Number(values.price) > 0 ? undefined : required(bc('finalPrice')),
        date: values.date ? undefined : required(bc('saleResult.contractDate')),
        handover:
          kind === 'sale' || values.handover ? undefined : required(bc('saleResult.deliveryDate')),
      };
      setErrors(next);
      return !isFilled(next);
    },
    input: (): SaleResultInput => ({
      kind,
      id: d.srvcCtrtCd,
      price: values.price === '' ? undefined : Number(values.price),
      date: values.date || undefined,
      handoverDate: kind === 'purchase' ? values.handover || undefined : undefined,
      buyer: values.buyer,
      file,
      fileUnqId: result?.tradeContractFile?.fileUnqId,
    }),
    saved: () => setFile(null),
  };
}

export type SaleResultFormState = ReturnType<typeof useSaleResultForm>;

// ── Termination confirmation ─────────────────────────────────────────────────

interface TerminationValues {
  /** Contract Document No., asked for only while the contract has none. */
  docNo: string;
  reason: string;
  /** yyyy-MM-dd */
  endDate: string;
  approver: { empNo: string; empNm: string } | null;
}

/**
 * A contract discontinued before its first save has no document number, which the number of the termination record
 * derives from: it is entered with the record.
 */
export const isDocumentNoMissing = (d: AnyContract) =>
  !d.ctrDocNum &&
  d.termination?.editable !== false &&
  !!d.availableActions?.includes('UPDATE_DOC_NUMBER');

export function useTerminationForm(d: AnyContract, kind: ContractKind) {
  const end = d.termination;
  /** A purchase contract takes no End Date: it ends on the approval date. */
  const dated = kind === 'sale';
  const documentNoMissing = isDocumentNoMissing(d);
  const stored: TerminationValues = {
    docNo: '',
    reason: terminationReasonCode(d),
    // The End Date is proposed as today.
    endDate: dated ? isoDate(end?.endDmy) || dayjs().format('YYYY-MM-DD') : '',
    approver: end?.atrzEmpNo
      ? { empNo: end.atrzEmpNo, empNm: end.atrzEmpNm ?? end.atrzEmpNo }
      : null,
  };
  const [typed, setTyped] = useState<TerminationValues | null>(null);
  const [errors, setErrors] = useState<
    Partial<Record<'docNo' | 'reason' | 'endDate' | 'approver', string>>
  >({});
  const values = typed ?? stored;

  return {
    values,
    errors,
    documentNoMissing,
    dirty: !!typed && !isSameQuery(typed, stored),
    change: (patch: Partial<TerminationValues>) => {
      setTyped({ ...values, ...patch });
      setErrors({});
    },
    validate: () => {
      const next = {
        docNo: !documentNoMissing || values.docNo.trim() ? undefined : required(bc('documentNo')),
        reason: values.reason ? undefined : required(bc('termination.reason')),
        endDate: !dated || values.endDate ? undefined : required(bc('termination.endDate')),
        approver: values.approver ? undefined : required(bc('approver')),
      };
      setErrors(next);
      return !isFilled(next);
    },
    documentNo: () => (documentNoMissing ? values.docNo.trim() : undefined),
    body: (): TerminationRequest => ({
      endRsnCd: values.reason,
      atrzEmpNo: values.approver?.empNo,
      endDt: values.endDate || undefined,
    }),
  };
}

export type TerminationFormState = ReturnType<typeof useTerminationForm>;
