import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import type { SaveContractDraftRequest } from '@/api/trade/brokerage-contract-api';
import type { ConsultingContract } from '@/api/trade/consulting-contract-api';
import { text } from '../_shared/application-display';
import { toDraftForm, toDraftRequest, validateDraft } from '../_shared/brokerage-contract-form';
import type { DraftErrors, DraftForm } from '../_shared/brokerage-contract-form';
import { cc } from './consulting-contract-display';

// Draft consulting contract (Edit, step 1): the fee block of every contract plus its own fields.

export interface ConsultingDraft extends DraftForm {
  contractDate: Dayjs | null;
  bank: string;
  accountNo: string;
  consultant: { empNo: string; empNm: string } | null;
}

export type ConsultingErrors = DraftErrors & Partial<Record<'bank' | 'accountNo', string>>;

/** `ddMMyyyy` of the server. */
const fromDmy = (value?: string) =>
  value && /^\d{8}$/.test(value)
    ? dayjs(`${value.slice(4)}-${value.slice(2, 4)}-${value.slice(0, 2)}`)
    : null;

/** The report is due 15 days after the contract date. */
export const issueDeadline = (contractDate: Dayjs | null) =>
  contractDate ? contractDate.add(15, 'day').format('DD-MM-YYYY') : '-';

export function toConsultingDraft(d: ConsultingContract): ConsultingDraft {
  return {
    // The balance of a consulting fee follows the report unless it is due at the execution.
    ...toDraftForm(d, 'RPT'),
    notFixed: false,
    contractDate: fromDmy(d.ctrtBgngDmy),
    bank: d.feeBnkNam ?? '',
    accountNo: d.feeAccNum ?? '',
    consultant: d.cnsltEmpNo ? { empNo: d.cnsltEmpNo, empNm: d.cnsltEmpNm ?? d.cnsltEmpNo } : null,
  };
}

const required = (label: string) => text('messages.sys.fieldRequired', { label });

export function validateConsultingDraft(
  form: ConsultingDraft,
  d: ConsultingContract,
): ConsultingErrors {
  const errors: ConsultingErrors = validateDraft(form, d);
  if (!form.bank.trim()) errors.bank = required(cc('bank'));
  if (!form.accountNo.trim()) errors.accountNo = required(cc('accountNo'));
  return errors;
}

export const toConsultingRequest = (
  form: ConsultingDraft,
  d: ConsultingContract,
): SaveContractDraftRequest => ({
  ...toDraftRequest(form, d),
  ctrtBgngDt: form.contractDate?.format('YYYY-MM-DD'),
  cnsltEmpNo: form.consultant?.empNo,
  feeBnkNam: form.bank.trim(),
  feeAccNum: form.accountNo.trim(),
});
