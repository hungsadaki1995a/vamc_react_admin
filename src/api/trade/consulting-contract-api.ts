import { apiGet, downloadListExcel } from '@/api/common/api-utils';
import type { PageQuery, PageResponse } from '@/api/common/api-utils';
import type {
  BrokerageContract,
  BrokerageContractRow,
  BrokerageContractSearch,
} from '@/api/trade/brokerage-contract-api';
import type { TradeAdditionalConsultation, TradeFile } from '@/api/trade/trade-api';

// Consulting contracts (/api/v1/consulting-contracts), Figma v0.8: VPA05020301 (list), …P01 (Edit), …P02
// (Details). The writes every contract has (draft, approval, executed copy, discontinuation, fee receipt) are in
// `brokerage-contract-api` with kind 'consulting'; the report and the follow-up consultations are in
// `trade-contract-api`.

export type ConsultingProgressCode =
  | 'DRAFTING'
  | 'CONSULTING_IN_PROGRESS'
  | 'ADDITIONAL_CONSULTATION'
  | 'CONSULTING_COMPLETED'
  | 'DISCONTINUED';

export type ConsultingDocumentCode =
  | 'DRAFT_CONTRACT'
  | 'FINAL_CONTRACT'
  | 'ADVANCE'
  | 'CONSULTING_REPORT'
  | 'FEE'
  | 'ADDITIONAL_CONSULTATION'
  | 'TERMINATION';

/** What the label of the Report Deadline says. */
export type ReportDeadlineCode = 'NOT_EXECUTED' | 'REMAINING' | 'OVERDUE' | 'ISSUED' | 'CLOSED';

export interface ReportDeadline {
  /** ddMMyyyy: contract date + 15 days. */
  reportDeadlineDmy?: string;
  reportDeadlineLabelCd?: ReportDeadlineCode;
  /** Days left; only with REMAINING / OVERDUE. */
  reportDeadlineDays?: number | null;
  cnsltRptpOpenDt?: string;
}

export interface ConsultingContractRow
  extends Omit<BrokerageContractRow, 'progressLabelCd' | 'documentCd'>, ReportDeadline {
  progressLabelCd?: ConsultingProgressCode;
  documentCd?: ConsultingDocumentCode | null;
  /** SALE, PUR. */
  cnsltTyCd?: string;
  cnsltTyNm?: string;
  feeAmt?: number | null;
}

export type ConsultingContractSearch = Omit<
  BrokerageContractSearch,
  'progressCds' | 'documentCd'
> & {
  progressCds?: ConsultingProgressCode[];
  documentCd?: ConsultingDocumentCode;
};

export interface ConsultingContract
  extends Omit<BrokerageContract, 'progressLabelCd' | 'documentCd'>, ReportDeadline {
  progressLabelCd?: ConsultingProgressCode;
  documentCd?: ConsultingDocumentCode | null;
  srvcAplyId?: string;
  cnsltTyCd?: string;
  cnsltTyNm?: string;
  cnsltEmpNo?: string;
  cnsltEmpNm?: string;
  feeBnkNam?: string;
  feeAccNum?: string;
  /** Agreed total fee. */
  feeAmt?: number | null;
  /** DRFT, APRQ, APRV, RDY, OPEN. */
  cnsltRptpSttsCd?: string;
  cnsltRptpFileUnqId?: string;
  cnsltRptpSmryCn?: string;
  /** Approver of the report, stored with it. */
  rptpAtrzEmpNo?: string;
  rptpAtrzEmpNm?: string;
  reportFiles?: TradeFile[];
  additionalConsultations?: TradeAdditionalConsultation[];
}

const BASE = '/api/v1/consulting-contracts';

export const getConsultingContracts = (search: ConsultingContractSearch, page: PageQuery) =>
  apiGet<PageResponse<ConsultingContractRow>>(BASE, { ...search, ...page });

export const downloadConsultingContractsExcel = (
  params: ConsultingContractSearch & Partial<PageQuery>,
) => downloadListExcel(`${BASE}/excel`, 'Consulting Contract Management', params);

export const getConsultingContract = (id: string) =>
  apiGet<ConsultingContract>(`${BASE}/${encodeURIComponent(id)}`);
