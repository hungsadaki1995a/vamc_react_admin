// NPL Management (VPA04020001 / VPA040200P01 / VPA040200P02): the items of the register/edit and detail popups.
// One definition drives both popups, so labels and item order stay the same.

export type NplFieldType = 'text' | 'number' | 'amount' | 'date' | 'select';

export interface NplField {
  label: string;
  type: NplFieldType;
  options?: string[];
  /** Placeholder / text of the ⓘ next to the label. */
  info?: string;
}

const GRADES = ['Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5'];

// TODO(schema): the select lists come from the Integrated Form code lists once the API exposes them.
export const NPL_FIELDS = {
  nplCd: { label: 'NPL Code', type: 'text' },
  category: { label: 'Asset Category', type: 'select', options: ['VAMC Asset', 'Sale Brokerage', 'Purchase Brokerage'] },
  nplNm: { label: 'NPL Name', type: 'text' },
  nplEngNm: { label: 'NPL Name (EN)', type: 'text' },
  nplStatus: { label: 'NPL Status', type: 'text' },

  loanCtrtNo: { label: 'Loan Contract No.', type: 'text' },
  assumAgrNo: { label: 'Debt Assumption Agreement No.', type: 'text' },
  creditExtTp: {
    label: 'Credit Extension Type',
    type: 'select',
    options: ['Credit Extension', 'Discount', 'Guarantee', 'Finance Lease'],
  },
  lendingMethod: {
    label: 'Lending Method',
    type: 'select',
    options: ['Per-loan Lending', 'Credit Line Lending', 'Installment Lending'],
  },
  interestRate: { label: 'Interest Rate (%)', type: 'number' },
  creditTerm: { label: 'Credit Term', type: 'select', options: ['Short-term', 'Medium/Long-term'] },
  loanCtrtDt: { label: 'Loan Contract Date', type: 'date' },
  loanDisbDt: { label: 'Loan Disbursement Date', type: 'date' },
  assumEndDt: { label: 'Debt Assumption Agreement End Date', type: 'date' },
  purposeIndustry: {
    label: 'Loan Purpose (by Industry)',
    type: 'select',
    options: ['Real Estate Business', 'Manufacturing', 'Trade and Services', 'Agriculture', 'Consumption'],
  },
  purposeSector: {
    label: 'Loan Purpose (by Sector)',
    type: 'select',
    options: ['Real estate investment/business', 'Living/consumption', 'Securities investment'],
  },
  purposeDesc: { label: 'Loan Purpose Description', type: 'text' },

  balanceDt: {
    label: 'Balance Reference Date',
    type: 'date',
    info: 'Reference date used to calculate the NPL balance',
  },
  currency: { label: 'Currency', type: 'select', options: ['VND', 'USD'] },
  outstanding: { label: 'Outstanding Debt (Original Currency)', type: 'amount' },
  overduePrin: { label: 'Actual Overdue Principal', type: 'amount' },
  prinOverdueDt: { label: 'Principal Overdue Date', type: 'date' },
  restructCnt: { label: 'Restructuring Count', type: 'number' },
  overdueInt: { label: 'Actual Overdue Interest', type: 'amount' },
  intOverdueDt: { label: 'Interest Overdue Date', type: 'date' },
  restructPrin: { label: 'Restructured Principal', type: 'amount' },
  provision: { label: 'Unused Loan Loss Provision', type: 'amount' },
  restructInt: { label: 'Restructured Interest', type: 'amount' },

  internalClass: { label: 'Internal Debt Classification', type: 'select', options: GRADES },
  cicClass: { label: 'CIC-referenced Debt Classification', type: 'select', options: GRADES },
  // The design names 8 form values but shows only "Auction".
  resolutionPlan: { label: 'Resolution Plan', type: 'select', options: ['Auction'] },
  resolutionDesc: { label: 'Resolution Plan Details', type: 'text' },

  disclosureStatus: { label: 'Disclosure Status', type: 'text' },
  disclosureStartDt: { label: 'Disclosure Start Date', type: 'date' },
  disclosureEndDt: { label: 'Disclosure End Date', type: 'date' },
  contractNo: { label: 'Related Contract', type: 'text' },
  lotNo: { label: 'LOT', type: 'text' },
  proposedPrice: { label: 'Proposed Sale Price', type: 'amount' },
  saleDt: { label: 'Sale Completion Date', type: 'date' },
  finalPrice: { label: 'Final Sale Price', type: 'amount' },
} satisfies Record<string, NplField>;

export type NplFieldKey = keyof typeof NPL_FIELDS;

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
  'prinOverdueDt',
  'restructCnt',
  'overdueInt',
  'intOverdueDt',
  'restructPrin',
  'provision',
  'restructInt',
];

export const EVALUATION_FIELDS: NplFieldKey[] = ['internalClass', 'cicClass', 'resolutionPlan', 'resolutionDesc'];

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

/** Items with a row of their own in both popups. */
export const FULL_ROW_FIELDS: ReadonlySet<NplFieldKey> = new Set<NplFieldKey>([
  'nplStatus',
  'restructInt',
  'resolutionPlan',
  'resolutionDesc',
]);
