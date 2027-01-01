// NPL Management (VPA04020001 / VPA040200P01 / VPA040200P02): the items of the register/edit and detail popups.
// One definition drives both popups, so labels and item order stay the same.

export type NplFieldType = 'text' | 'number' | 'amount' | 'date' | 'select';

export interface NplField {
  label: string;
  type: NplFieldType;
  /** Select items: common code group of the options (`/api/v1/codes`). */
  group?: string;
  /** Text items: server limit, when it is not the usual 200. */
  max?: number;
  /** Placeholder / text of the ⓘ next to the label. */
  info?: string;
}

export const NPL_FIELDS = {
  nplCd: { label: 'NPL Code', type: 'text' },
  category: { label: 'Asset Category', type: 'select', group: 'NPL_AST_SE_CD' },
  nplNm: { label: 'NPL Name', type: 'text' },
  nplEngNm: { label: 'NPL Name (EN)', type: 'text' },
  nplStatus: { label: 'NPL Status', type: 'text' },

  loanCtrtNo: { label: 'Loan Contract No.', type: 'text' },
  assumAgrNo: { label: 'Debt Assumption Agreement No.', type: 'text' },
  creditExtTp: { label: 'Credit Extension Type', type: 'select', group: 'LOAN_CTRT_TYPE_CD' },
  lendingMethod: { label: 'Lending Method', type: 'select', group: 'CIC_LEND_MTHD_CD' },
  interestRate: { label: 'Interest Rate (%)', type: 'number' },
  creditTerm: { label: 'Credit Term', type: 'select', group: 'CIC_CRDT_TRM_CD' },
  loanCtrtDt: { label: 'Loan Contract Date', type: 'date' },
  loanDisbDt: { label: 'Loan Disbursement Date', type: 'date' },
  assumEndDt: { label: 'Debt Assumption Agreement End Date', type: 'date' },
  purposeIndustry: {
    label: 'Loan Purpose (by Industry)',
    type: 'select',
    group: 'CIC_ECNM_INDST_CD',
  },
  purposeSector: {
    label: 'Loan Purpose (by Sector)',
    type: 'select',
    group: 'CIC_LOAN_PRPS_FLD_CD',
  },
  purposeDesc: { label: 'Loan Purpose Description', type: 'text' },

  balanceDt: {
    label: 'Balance Reference Date',
    type: 'date',
    info: 'Reference date used to calculate the NPL balance',
  },
  currency: { label: 'Currency', type: 'select', group: 'CRNC_CD' },
  outstanding: { label: 'Outstanding Debt (Original Currency)', type: 'amount' },
  overduePrin: { label: 'Actual Overdue Principal', type: 'amount' },
  onBookPrin: { label: 'On-book Principal Balance', type: 'amount' },
  offBookPrin: { label: 'Off-book Principal Balance', type: 'amount' },
  totalPrin: { label: 'Total Outstanding Principal', type: 'amount' },
  prinOverdueDt: { label: 'Principal Overdue Date', type: 'date' },
  restructCnt: { label: 'Restructuring Count', type: 'number' },
  overdueInt: { label: 'Actual Overdue Interest', type: 'amount' },
  intOverdueDt: { label: 'Interest Overdue Date', type: 'date' },
  restructPrin: { label: 'Restructured Principal', type: 'amount' },
  provision: { label: 'Unused Loan Loss Provision', type: 'amount' },
  restructInt: { label: 'Restructured Interest', type: 'amount' },
  penalty: { label: 'Penalty', type: 'amount' },
  unpaidFees: { label: 'Unpaid Fees', type: 'amount' },
  unpaidInt: { label: 'Unpaid Interest', type: 'amount' },
  duesTotal: {
    label: 'Total Interest, Penalty and Fees',
    type: 'amount',
    info: 'Interest, penalty and unpaid fees as one sum, the way the application form (Form 04) prints it. Saved as entered, not calculated',
  },

  internalClass: {
    label: 'Internal Debt Classification',
    type: 'select',
    group: 'BND_CLSF_GRD_CD',
  },
  cicClass: {
    label: 'CIC-referenced Debt Classification',
    type: 'select',
    group: 'CIC_CLSF_GRD_CD',
  },
  appraisalAmt: {
    label: 'Appraisal Amount',
    type: 'amount',
    info: 'Appraised value of the loan, e.g. the total of an appraisal report',
  },
  resolutionPlan: { label: 'Resolution Plan', type: 'select', group: 'BND_PRCS_MSRS_CD' },
  resolutionDesc: { label: 'Resolution Plan Details', type: 'text' },

  disclosureStatus: { label: 'Disclosure Status', type: 'text' },
  disclosureStartDt: { label: 'Disclosure Start Date', type: 'date' },
  disclosureEndDt: { label: 'Disclosure End Date', type: 'date' },
  contractNo: { label: 'Related Contract', type: 'text' },
  lotNo: { label: 'LOT', type: 'text' },
  proposedPrice: { label: 'Proposed Sale Price', type: 'amount' },
  saleDt: { label: 'Sale Completion Date', type: 'date' },
  finalPrice: { label: 'Final Sale Price', type: 'amount' },

  fiCustomerNo: {
    label: 'FI Customer No.',
    type: 'text',
    max: 100,
    info: 'Customer number assigned by the creditor financial institution. Links the debtor with this number at the same institution',
  },
  cicCustomerNo: {
    label: 'CIC Customer No.',
    type: 'text',
    max: 12,
    info: 'Customer number assigned by the Credit Information Center (CIC). Used when the FI Customer No. finds no debtor',
  },
} satisfies Record<string, NplField>;

export type NplFieldKey = keyof typeof NPL_FIELDS;

/** Platform term (2 levels): the Credit Term of an NPL saved without a CIC code. */
export const PLATFORM_TERM_GROUP = 'BND_MTRY_SE_CD';

/** Code groups of the select items, in item order: the Register/Edit popup loads them in one call. */
export const NPL_CODE_GROUPS: readonly string[] = [
  ...(Object.values(NPL_FIELDS) as NplField[]).flatMap((field) =>
    field.group ? [field.group] : [],
  ),
  PLATFORM_TERM_GROUP,
];

/** Dates are DD-MM-YYYY; amounts are plain numbers ("1234.5"), formatted by currency when shown. */
export type NplValues = Partial<Record<NplFieldKey, string>>;

export const LOAN_FIELDS: NplFieldKey[] = [
  'loanCtrtNo',
  'assumAgrNo',
  'creditExtTp',
  'lendingMethod',
  'interestRate',
  'creditTerm',
  'loanCtrtDt',
  'loanDisbDt',
  'assumEndDt',
  'purposeIndustry',
  'purposeSector',
  'purposeDesc',
];

export const AMOUNT_FIELDS: NplFieldKey[] = [
  'balanceDt',
  'currency',
  'outstanding',
  'overduePrin',
  'onBookPrin',
  'offBookPrin',
  'totalPrin',
  'prinOverdueDt',
  'restructCnt',
  'overdueInt',
  'intOverdueDt',
  'restructPrin',
  'restructInt',
  'provision',
  'penalty',
  'unpaidFees',
  'unpaidInt',
  'duesTotal',
];

export const EVALUATION_FIELDS: NplFieldKey[] = [
  'internalClass',
  'cicClass',
  'appraisalAmt',
  'resolutionPlan',
  'resolutionDesc',
];

export const DISCLOSURE_FIELDS: NplFieldKey[] = [
  'disclosureStatus',
  'disclosureStartDt',
  'disclosureEndDt',
  'contractNo',
  'lotNo',
  'proposedPrice',
  'saleDt',
  'finalPrice',
];

/** Numbers the server finds the debtor with. */
export const DEBTOR_LINK_FIELDS: NplFieldKey[] = ['fiCustomerNo', 'cicCustomerNo'];

/** Items followed by an empty cell, so the next one starts a row (design). */
export const BLANK_AFTER_FIELDS: ReadonlySet<NplFieldKey> = new Set<NplFieldKey>([
  'totalPrin',
  'duesTotal',
  'appraisalAmt',
]);

/** Items with a row of their own in both popups. */
export const FULL_ROW_FIELDS: ReadonlySet<NplFieldKey> = new Set<NplFieldKey>([
  'nplStatus',
  'resolutionPlan',
  'resolutionDesc',
]);
