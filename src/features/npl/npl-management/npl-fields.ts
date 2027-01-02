// NPL Management (VPA04020001 / VPA040200P01 / VPA040200P02): the items of the register/edit and detail popups.
// One definition drives both popups, so labels and item order stay the same. Labels: `npl.management.fields.<item>`.

export type NplFieldType = 'text' | 'number' | 'amount' | 'date' | 'select';

export interface NplField {
  type: NplFieldType;
  /** Select items: common code group of the options (`/api/v1/codes`). */
  group?: string;
  /** Text items: server limit, when it is not the usual 200. */
  max?: number;
  /** Has a ⓘ next to the label: text `npl.management.info.<item>`. */
  info?: boolean;
}

export const NPL_FIELDS = {
  nplCd: { type: 'text' },
  category: { type: 'select', group: 'NPL_AST_SE_CD' },
  nplNm: { type: 'text' },
  nplEngNm: { type: 'text' },
  nplStatus: { type: 'text' },

  loanCtrtNo: { type: 'text' },
  assumAgrNo: { type: 'text' },
  creditExtTp: { type: 'select', group: 'LOAN_CTRT_TYPE_CD' },
  lendingMethod: { type: 'select', group: 'CIC_LEND_MTHD_CD' },
  interestRate: { type: 'number' },
  creditTerm: { type: 'select', group: 'CIC_CRDT_TRM_CD' },
  loanCtrtDt: { type: 'date' },
  loanDisbDt: { type: 'date' },
  assumEndDt: { type: 'date' },
  purposeIndustry: {
    type: 'select',
    group: 'CIC_ECNM_INDST_CD',
  },
  purposeSector: {
    type: 'select',
    group: 'CIC_LOAN_PRPS_FLD_CD',
  },
  purposeDesc: { type: 'text' },

  balanceDt: {
    type: 'date',
    info: true,
  },
  currency: { type: 'select', group: 'CRNC_CD' },
  outstanding: { type: 'amount' },
  overduePrin: { type: 'amount' },
  onBookPrin: { type: 'amount' },
  offBookPrin: { type: 'amount' },
  totalPrin: { type: 'amount' },
  prinOverdueDt: { type: 'date' },
  restructCnt: { type: 'number' },
  overdueInt: { type: 'amount' },
  intOverdueDt: { type: 'date' },
  restructPrin: { type: 'amount' },
  provision: { type: 'amount' },
  restructInt: { type: 'amount' },
  penalty: { type: 'amount' },
  unpaidFees: { type: 'amount' },
  unpaidInt: { type: 'amount' },
  duesTotal: {
    type: 'amount',
    info: true,
  },

  internalClass: {
    type: 'select',
    group: 'BND_CLSF_GRD_CD',
  },
  cicClass: {
    type: 'select',
    group: 'CIC_CLSF_GRD_CD',
  },
  appraisalAmt: {
    type: 'amount',
    info: true,
  },
  resolutionPlan: { type: 'select', group: 'BND_PRCS_MSRS_CD' },
  resolutionDesc: { type: 'text' },

  disclosureStatus: { type: 'text' },
  disclosureStartDt: { type: 'date' },
  disclosureEndDt: { type: 'date' },
  contractNo: { type: 'text' },
  lotNo: { type: 'text' },
  proposedPrice: { type: 'amount' },
  saleDt: { type: 'date' },
  finalPrice: { type: 'amount' },

  fiCustomerNo: {
    type: 'text',
    max: 100,
    info: true,
  },
  cicCustomerNo: {
    type: 'text',
    max: 12,
    info: true,
  },
} satisfies Record<string, NplField>;

export type NplFieldKey = keyof typeof NPL_FIELDS;

/** Items with a ⓘ. */
export type NplInfoKey = {
  [K in NplFieldKey]: (typeof NPL_FIELDS)[K] extends { info: boolean } ? K : never;
}[NplFieldKey];
export const hasInfo = (key: NplFieldKey): key is NplInfoKey => 'info' in NPL_FIELDS[key];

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
