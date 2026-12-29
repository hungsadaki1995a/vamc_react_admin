import type { CicSearchType, CicSheet } from '@/api/npl/cic-api';

// CIC Data Management (VPA04010001 / VPA04010002 / VPA040100P02 / P03): Integrated Form sheet definitions.
// One definition per sheet (debt, collateral asset) drives the list columns, the register/edit popup and the detail
// popup, so the three stay in the same order as the Integrated Form. Field keys are the server's field names.

export type CicFieldType =
  | 'text'
  /** Thousands separated, decimals allowed. */
  | 'amount'
  /** Rate or coordinate, as is. */
  | 'decimal'
  | 'count'
  /** Text made of digits only. */
  | 'digits'
  | 'date'
  /** Common code of `group`. */
  | 'code'
  /** One of the fixed `options`. */
  | 'option'
  | 'branch'
  | 'province'
  | 'ward'
  /** Set by the server. */
  | 'readonly';

export interface CicOption {
  value: string;
  label: string;
}

export interface CicField {
  label: string;
  /** Label in the popups when it differs from the list column name. */
  formLabel?: string;
  /** List column width (design). */
  width: number;
  /** Default: text. */
  type?: CicFieldType;
  /** Common code group (`type: 'code'`). */
  group?: string;
  options?: CicOption[];
  /** Length limit of a typed value (server). */
  max?: number;
  /** Required when its section is shown (* marked, E01). */
  required?: boolean;
}

/** Popup values as text: dates `ddMMyyyy`, numbers with a decimal point, codes. */
export type CicValues = Record<string, string>;

/** List header tree: a field key, or a header group over its children. */
export type CicColumnNode = string | { title: string; children: CicColumnNode[] };

export interface CicSection {
  /** Detail popup title. */
  title: string;
  /** Register/edit popup title, when it differs (e.g. "… (when Customer Type is Individual)"). */
  formTitle?: string;
  fields: string[];
  /** Shown only when this returns true (Customer Type / Collateral Type Code areas). */
  when?: (values: CicValues) => boolean;
}

export interface CicSheetConfig {
  sheet: CicSheet;
  /** Row id in the server's response. */
  idField: string;
  fields: Record<string, CicField>;
  /** Columns the server can sort by. */
  sortFields: string[];
  /** Duplicate key (C01 overwrite), required and read only in edit mode. */
  keyFields: string[];
  columns: CicColumnNode[];
  sections: CicSection[];
  searchOptions: { value: CicSearchType; label: string }[];
}

const INDIVIDUAL = 'P';
const CORPORATE = 'O';

const CUSTOMER_TYPES: CicOption[] = [
  { value: INDIVIDUAL, label: 'Individual' },
  { value: CORPORATE, label: 'Corporate' },
];
const COLLATERAL_STATUSES: CicOption[] = [
  { value: 'Y', label: 'Secured' },
  { value: 'N', label: 'Unsecured' },
];
const NOTARIZATIONS: CicOption[] = [
  { value: 'Y', label: 'Notarized' },
  { value: 'N', label: 'Not Notarized' },
];
const REGISTRATIONS: CicOption[] = [
  { value: 'Y', label: 'Registered' },
  { value: 'N', label: 'Not Registered' },
];

/** Customer columns shared by both sheets (Customer Information group of the Integrated Form). */
const CUSTOMER_FIELDS: Record<string, CicField> = {
  rowNo: { label: 'No.', width: 80, type: 'readonly' },
  cicCd: { label: 'CIC Code', width: 97, max: 20 },
  crdtrDbtrCd: { label: 'Customer No.', width: 118, max: 100 },
  dbtrNm: { label: 'Customer Name', width: 132, max: 200 },
  dbtrTypeCd: {
    label: 'Customer Type (Individual/Corporate)',
    width: 255,
    type: 'option',
    options: CUSTOMER_TYPES,
  },
  cccdNo: { label: 'Citizen ID No.', width: 127, max: 50, required: true },
  uiiIssuDmy: { label: 'Issue Date', width: 99, type: 'date' },
  uiiIssuInstNm: { label: 'Issuing Authority', width: 135, max: 200 },
  brno: { label: 'Tax Code', width: 97, max: 50, required: true },
  estbDmy: { label: 'Establishment Date', width: 150, type: 'date' },
  empCnt: { label: 'Number of Employees', width: 165, type: 'count' },
  chtrCptlAmt: { label: 'Charter Capital (VND mil.)', width: 186, type: 'amount' },
  rprNm: { label: 'Representative Name', width: 162, max: 200, required: true },
  rprIdNo: { label: 'Representative Citizen ID No.', width: 204, max: 50, required: true },
  rprIdIssuDmy: { label: 'Issue Date', width: 99, type: 'date' },
  rprIdIssuInstNm: { label: 'Issuing Authority', width: 135, max: 200 },
  entShpCd: { label: 'Enterprise Type', width: 129, type: 'code', group: 'CIC_ENT_SHP_CD' },
  telNo: { label: 'Phone Number', width: 125, max: 30 },
};

const isIndividual = (values: CicValues) => values.dbtrTypeCd === INDIVIDUAL;
const isCorporate = (values: CicValues) => values.dbtrTypeCd === CORPORATE;

const CUSTOMER_COLUMNS: CicColumnNode[] = [
  'rowNo',
  'cicCd',
  'crdtrDbtrCd',
  'dbtrNm',
  'dbtrTypeCd',
  { title: 'Individual', children: ['cccdNo', 'uiiIssuDmy', 'uiiIssuInstNm'] },
  {
    title: 'Corporate',
    children: [
      'brno',
      'estbDmy',
      'empCnt',
      'chtrCptlAmt',
      'rprNm',
      'rprIdNo',
      'rprIdIssuDmy',
      'rprIdIssuInstNm',
    ],
  },
  'entShpCd',
  'telNo',
];

const CUSTOMER_SECTIONS: CicSection[] = [
  {
    title: 'Customer Information',
    fields: ['rowNo', 'cicCd', 'crdtrDbtrCd', 'dbtrNm', 'dbtrTypeCd', 'entShpCd', 'telNo'],
  },
  {
    title: 'Customer Information - Individual',
    formTitle: 'Customer Information - Individual (when Customer Type is Individual)',
    fields: ['cccdNo', 'uiiIssuDmy', 'uiiIssuInstNm'],
    when: isIndividual,
  },
  {
    title: 'Customer Information - Corporate',
    formTitle: 'Customer Information - Corporate (when Customer Type is Corporate)',
    fields: [
      'brno',
      'estbDmy',
      'empCnt',
      'chtrCptlAmt',
      'rprNm',
      'rprIdNo',
      'rprIdIssuDmy',
      'rprIdIssuInstNm',
    ],
    when: isCorporate,
  },
];

const CREDIT_INSTITUTION_FIELDS: Record<string, CicField> = {
  fnstBrnchCd: {
    label: 'Credit Institution Branch Code',
    width: 210,
    type: 'branch',
    required: true,
  },
  fnstBrnchNm: { label: 'Credit Institution Branch Name', width: 213, type: 'readonly' },
  rptDmy: { label: 'Report Date', width: 108, type: 'date' },
};

// ── Debt sheet (VPA04010001 Debt tab, 50 columns) ────────────────────────────

export const DEBT_SHEET: CicSheetConfig = {
  sheet: 'debt',
  idField: 'cicDebtRowId',
  fields: {
    ...CUSTOMER_FIELDS,
    dbtrTypeCd: { ...CUSTOMER_FIELDS.dbtrTypeCd, required: true },
    distCd: { label: 'District', width: 82, type: 'ward', required: true },
    mctpvCd: { label: 'Province/City', width: 116, type: 'province', required: true },
    daddr: { label: 'Detailed Address', width: 137, max: 300, required: true },
    actTknCd: {
      label: 'Actions Taken by Credit Institution',
      width: 234,
      type: 'code',
      group: 'CIC_NPL_PRCS_CD',
    },
    entSalsSttsYn: {
      label: 'Business Status',
      width: 130,
      type: 'code',
      group: 'ENT_SALS_STTS_YN',
    },
    dbtrCrdntAttGrdNo: {
      label: 'Cooperation Attitude',
      width: 158,
      type: 'code',
      group: 'DBTR_CRDNT_ATT_GRD_NO',
    },
    ...CREDIT_INSTITUTION_FIELDS,
    loanCtrtNo: { label: 'Loan Contract No.', width: 143, max: 100, required: true },
    cltrAstSttsCd: {
      label: 'Collateral Asset Status',
      width: 168,
      type: 'option',
      options: COLLATERAL_STATUSES,
    },
    daaNum: { label: 'Debt Assumption Agreement No.', width: 226, max: 100, required: true },
    loanDsbrDmy: { label: 'Loan Disbursement Date', width: 180, type: 'date' },
    daaEndDmy: { label: 'Debt Assumption Agreement End Date', width: 259, type: 'date' },
    crdTrmCd: { label: 'Credit Term Code', width: 147, type: 'code', group: 'CIC_CRDT_TRM_CD' },
    crdExtCd: {
      label: 'Credit Extension Type',
      width: 164,
      type: 'code',
      group: 'CIC_CRDT_EXTSN_SE_CD',
    },
    lndMthCd: { label: 'Lending Method', width: 133, type: 'code', group: 'CIC_LEND_MTHD_CD' },
    crncCd: { label: 'Currency Code', width: 126, type: 'code', group: 'CRNC_CD' },
    prnBlnc: {
      label: 'Outstanding Debt in Original Currency (VND mil.)',
      width: 315,
      type: 'amount',
    },
    lonInrRat: { label: 'Interest Rate', width: 112, type: 'decimal' },
    bndClsfGrdCd: {
      label: 'Internal Debt Classification',
      width: 192,
      type: 'code',
      group: 'BND_CLSF_GRD_CD',
    },
    cicClsCd: {
      label: 'Debt Classification after CIC Reference',
      width: 260,
      type: 'code',
      group: 'CIC_CLSF_GRD_CD',
    },
    ovdPrnAmt: { label: 'Actual Overdue Principal (VND mil.)', width: 239, type: 'amount' },
    prnOvdDmy: { label: 'Principal Overdue Date', width: 170, type: 'date' },
    ovdIntAmt: { label: 'Actual Overdue Interest (VND mil.)', width: 234, type: 'amount' },
    intOvdDmy: { label: 'Interest Overdue Date', width: 164, type: 'date' },
    rstCnt: { label: 'Repayment Rescheduling Count', width: 222, type: 'count' },
    rstPrnAmt: { label: 'Rescheduled Principal Amount (VND mil.)', width: 273, type: 'amount' },
    rstIntAmt: { label: 'Rescheduled Interest Amount (VND mil.)', width: 268, type: 'amount' },
    prpIndCd: {
      label: 'Loan Purpose by Economic Sector',
      width: 234,
      type: 'code',
      group: 'CIC_ECNM_INDST_CD',
    },
    prpSctCd: {
      label:
        'Loan Purpose by Field: Real estate investment/business, Living/consumption, Securities investment',
      formLabel: 'Loan Purpose by Field',
      width: 601,
      type: 'code',
      group: 'CIC_LOAN_PRPS_FLD_CD',
    },
    prpDsc: { label: 'Loan Purpose Description', width: 186, max: 500 },
  },
  sortFields: [
    'rowNo',
    'cicCd',
    'crdtrDbtrCd',
    'fnstBrnchCd',
    'fnstBrnchNm',
    'rptDmy',
    'loanCtrtNo',
    'prnBlnc',
  ],
  keyFields: ['fnstBrnchCd', 'loanCtrtNo', 'daaNum'],
  columns: [
    {
      title: 'Customer Information',
      children: [
        ...CUSTOMER_COLUMNS,
        { title: 'Address', children: ['distCd', 'mctpvCd', 'daddr'] },
        'actTknCd',
        'entSalsSttsYn',
        'dbtrCrdntAttGrdNo',
      ],
    },
    {
      title: 'Debt Information',
      children: [
        'fnstBrnchCd',
        'fnstBrnchNm',
        'rptDmy',
        'loanCtrtNo',
        'cltrAstSttsCd',
        'daaNum',
        'loanDsbrDmy',
        'daaEndDmy',
        'crdTrmCd',
        'crdExtCd',
        'lndMthCd',
        'crncCd',
        'prnBlnc',
        'lonInrRat',
        'bndClsfGrdCd',
        'cicClsCd',
        'ovdPrnAmt',
        'prnOvdDmy',
        'ovdIntAmt',
        'intOvdDmy',
        'rstCnt',
        'rstPrnAmt',
        'rstIntAmt',
        'prpIndCd',
        'prpSctCd',
        'prpDsc',
      ],
    },
  ],
  sections: [
    ...CUSTOMER_SECTIONS,
    { title: 'Address', fields: ['distCd', 'mctpvCd', 'daddr'] },
    {
      title: 'Credit Institution Handling Status',
      fields: ['actTknCd', 'entSalsSttsYn', 'dbtrCrdntAttGrdNo'],
    },
    {
      title: 'Debt Information - Credit Institution',
      fields: ['fnstBrnchCd', 'fnstBrnchNm', 'rptDmy'],
    },
    {
      title: 'Debt Information - Credit',
      fields: [
        'loanCtrtNo',
        'cltrAstSttsCd',
        'daaNum',
        'loanDsbrDmy',
        'daaEndDmy',
        'crdTrmCd',
        'crdExtCd',
        'lndMthCd',
        'crncCd',
        'prnBlnc',
        'lonInrRat',
        'bndClsfGrdCd',
        'cicClsCd',
      ],
    },
    {
      title: 'Debt Information - Overdue, Rescheduling',
      fields: [
        'ovdPrnAmt',
        'prnOvdDmy',
        'ovdIntAmt',
        'intOvdDmy',
        'rstCnt',
        'rstPrnAmt',
        'rstIntAmt',
      ],
    },
    {
      title: 'Debt Information - Loan Purpose',
      fields: ['prpIndCd', 'prpSctCd', 'prpDsc'],
    },
  ],
  searchOptions: [
    { value: 'CIC_CD', label: 'CIC Code' },
    { value: 'CUS_NUM', label: 'Customer No.' },
    { value: 'LOAN_CTRT_NO', label: 'Loan Contract No.' },
    { value: 'DBTR_NM', label: 'Customer Name' },
    { value: 'FNST_BRNCH_NM', label: 'Credit Institution Branch Name' },
  ],
};

// ── Collateral asset sheet (VPA04010001 Collateral Asset tab, 61 columns) ────

export const REAL_ESTATE = 'Real Estate';
export const VEHICLES = 'Vehicles';
export const MACHINERY = 'Machinery/Equipment';
export const SECURITIES = 'Securities';
export const PROPERTY_RIGHTS = 'Property Rights';

/** Asset area of a CIC collateral type code (`CIC_CLTR_TYPE_CD`); undefined = a type without its own fields. */
export function collateralArea(code = ''): string | undefined {
  if (code === '100' || code.startsWith('2')) return SECURITIES;
  if (code.startsWith('302')) return MACHINERY;
  if (code.startsWith('306')) return VEHICLES;
  if (code.startsWith('4') || code === '601') return REAL_ESTATE;
  if (code.startsWith('5') || code === '602') return PROPERTY_RIGHTS;
  return undefined;
}

const collateralType = (area: string) => (values: CicValues) =>
  collateralArea(values.cltTypCd) === area;

export const COLLATERAL_SHEET: CicSheetConfig = {
  sheet: 'collateral',
  idField: 'cicCltrRowId',
  fields: {
    ...CUSTOMER_FIELDS,
    custAddr: { label: 'Address', width: 104, max: 300 },
    ...CREDIT_INSTITUTION_FIELDS,
    crdCltCd: { label: 'Credit Collateral Code', width: 164, max: 50, required: true },
    cltTypCd: {
      label: 'Collateral Type Code',
      width: 158,
      type: 'code',
      group: 'CIC_CLTR_TYPE_CD',
      required: true,
    },
    reAstTypeCd: {
      label: 'Detailed Real Estate Asset Type',
      width: 219,
      type: 'code',
      group: 'LAND_AST_CLSF_CD',
    },
    landUsePrpsCd: { label: 'Purpose of Use', width: 127, type: 'code', group: 'LAND_USE_PRPS_CD' },
    areaVal: { label: 'Area (㎡)', width: 94, type: 'amount' },
    longitude: { label: 'Longitude', width: 97, type: 'decimal' },
    latitude: { label: 'Latitude', width: 86, type: 'decimal' },
    cltrImgPath: { label: 'Collateral Asset Image Path', width: 196, max: 500 },
    vhclTypeCd: { label: 'Vehicle Type', width: 114, type: 'code', group: 'TRNS_MNS_CLSF_CD' },
    vhclDtlTypeCd: {
      label: 'Detailed Vehicle Type',
      width: 162,
      type: 'code',
      group: 'VHCL_DTL_CLSF_CD',
    },
    vhclPrps: { label: 'Vehicle Purpose of Use', width: 171, max: 200 },
    vhclBrand: { label: 'Brand', width: 80, max: 100 },
    vhclLoadCap: { label: 'Load Capacity', width: 121, max: 50 },
    vhclMfgYr: { label: 'Year of Manufacture', width: 155, type: 'digits', max: 4 },
    vhclMfgCntry: { label: 'Place of Manufacture', width: 160, max: 100 },
    mchnTypeCd: {
      label: 'Machinery/Equipment Type',
      width: 196,
      type: 'code',
      group: 'MCHN_EQPM_CLSF_CD',
    },
    mchnPrps: { label: 'Machinery/Equipment Purpose of Use', width: 254, max: 200 },
    mchnMfgYr: { label: 'Year of Manufacture', width: 155, type: 'digits', max: 4 },
    mchnMfgCntry: { label: 'Place of Manufacture', width: 160, max: 100 },
    scrtTypeCd: { label: 'Securities Type', width: 127, type: 'code', group: 'MSCRT_CLSF_CD' },
    prptRghtTypeCd: {
      label: 'Receivable/Property Right Origin Type',
      width: 256,
      type: 'code',
      group: 'BND_CLM_RGHT_CLSF_CD',
    },
    totCltAmt: { label: 'Total Collateral Value (VND mil.)', width: 219, type: 'amount' },
    loanCltAmt: {
      label: 'Collateral Value for Customer Loan (VND mil.)',
      width: 296,
      type: 'amount',
    },
    rcntCltrWrthAmt: { label: 'Latest Appraised Value (VND mil.)', width: 231, type: 'amount' },
    aprAgncNm: { label: 'Appraisal Agency', width: 139, max: 200 },
    aprDmy: { label: 'Appraisal Date', width: 123, type: 'date' },
    lonCtrNum: { label: 'Credit Contract No.', width: 149, max: 100, required: true },
    shrdFnstBrnchCd: {
      label: 'Other Credit Institution Branch Code Receiving Joint Collateral',
      width: 391,
      type: 'digits',
      max: 15,
    },
    shrdFnstBrnchNm: {
      label: 'Credit Institution Branch Name Using Joint Collateral',
      width: 336,
      max: 200,
    },
    shrdCusNum: { label: 'Joint Collateral Customer No.', width: 205, max: 100 },
    shrdCusNm: { label: 'Joint Asset Customer Name', width: 199, max: 200 },
    ownNm: { label: 'Asset Owner Name', width: 150, max: 200 },
    cltrDaddr: { label: 'Detailed Address', width: 137, max: 300 },
    wardCd: { label: 'Ward/Commune', width: 133, type: 'ward' },
    mctpvCd: { label: 'Province/City', width: 116, type: 'province' },
    notarYn: { label: 'Notarization Status', width: 149, type: 'option', options: NOTARIZATIONS },
    cltrRghtStngRegYn: {
      label: 'Secured Transaction Registration',
      width: 228,
      type: 'option',
      options: REGISTRATIONS,
    },
    ownTypeCd: {
      label: 'Owned by Borrower or Third Party',
      width: 233,
      type: 'code',
      group: 'OWN_TYP_CD',
    },
    cltrDsc: { label: 'Collateral Description', width: 190, max: 4000 },
  },
  sortFields: [
    'rowNo',
    'cicCd',
    'crdtrDbtrCd',
    'fnstBrnchCd',
    'fnstBrnchNm',
    'rptDmy',
    'crdCltCd',
    'totCltAmt',
  ],
  keyFields: ['fnstBrnchCd', 'crdCltCd', 'lonCtrNum'],
  columns: [
    { title: 'Customer Information', children: [...CUSTOMER_COLUMNS, 'custAddr'] },
    {
      title: 'Collateral Asset Information',
      children: [
        'fnstBrnchCd',
        'fnstBrnchNm',
        'rptDmy',
        'crdCltCd',
        'cltTypCd',
        {
          title: REAL_ESTATE,
          children: [
            'reAstTypeCd',
            'landUsePrpsCd',
            'areaVal',
            'longitude',
            'latitude',
            'cltrImgPath',
          ],
        },
        {
          title: VEHICLES,
          children: [
            'vhclTypeCd',
            'vhclDtlTypeCd',
            'vhclPrps',
            'vhclBrand',
            'vhclLoadCap',
            'vhclMfgYr',
            'vhclMfgCntry',
          ],
        },
        { title: MACHINERY, children: ['mchnTypeCd', 'mchnPrps', 'mchnMfgYr', 'mchnMfgCntry'] },
        { title: SECURITIES, children: ['scrtTypeCd'] },
        { title: PROPERTY_RIGHTS, children: ['prptRghtTypeCd'] },
        'totCltAmt',
        'loanCltAmt',
        'rcntCltrWrthAmt',
        'aprAgncNm',
        'aprDmy',
        'lonCtrNum',
        'shrdFnstBrnchCd',
        'shrdFnstBrnchNm',
        'shrdCusNum',
        'shrdCusNm',
        'ownNm',
        { title: 'Address', children: ['cltrDaddr', 'wardCd', 'mctpvCd'] },
        'notarYn',
        'cltrRghtStngRegYn',
        'ownTypeCd',
        'cltrDsc',
      ],
    },
  ],
  sections: [
    ...CUSTOMER_SECTIONS,
    { title: 'Customer Address', fields: ['custAddr'] },
    { title: 'Credit Institution', fields: ['fnstBrnchCd', 'fnstBrnchNm', 'rptDmy'] },
    { title: 'Collateral Basics', fields: ['crdCltCd', 'cltTypCd', 'lonCtrNum'] },
    {
      title: REAL_ESTATE,
      formTitle: 'Real Estate (when Collateral Type Code is Real Estate)',
      fields: ['reAstTypeCd', 'landUsePrpsCd', 'areaVal', 'longitude', 'latitude', 'cltrImgPath'],
      when: collateralType(REAL_ESTATE),
    },
    {
      title: VEHICLES,
      formTitle: 'Vehicles (when Collateral Type Code is Vehicles)',
      fields: [
        'vhclTypeCd',
        'vhclDtlTypeCd',
        'vhclPrps',
        'vhclBrand',
        'vhclLoadCap',
        'vhclMfgYr',
        'vhclMfgCntry',
      ],
      when: collateralType(VEHICLES),
    },
    {
      title: MACHINERY,
      formTitle: 'Machinery/Equipment (when Collateral Type Code is Machinery/Equipment)',
      fields: ['mchnTypeCd', 'mchnPrps', 'mchnMfgYr', 'mchnMfgCntry'],
      when: collateralType(MACHINERY),
    },
    {
      title: SECURITIES,
      formTitle: 'Securities (when Collateral Type Code is Securities)',
      fields: ['scrtTypeCd'],
      when: collateralType(SECURITIES),
    },
    {
      title: PROPERTY_RIGHTS,
      formTitle: 'Property Rights (when Collateral Type Code is Property Rights)',
      fields: ['prptRghtTypeCd'],
      when: collateralType(PROPERTY_RIGHTS),
    },
    {
      title: 'Collateral Value',
      fields: ['totCltAmt', 'loanCltAmt', 'rcntCltrWrthAmt', 'aprAgncNm', 'aprDmy'],
    },
    {
      title: 'Joint Collateral',
      fields: ['shrdFnstBrnchCd', 'shrdFnstBrnchNm', 'shrdCusNum', 'shrdCusNm'],
    },
    { title: 'Ownership, Rights', fields: ['ownNm', 'notarYn', 'cltrRghtStngRegYn', 'ownTypeCd'] },
    { title: 'Collateral Location', fields: ['cltrDaddr', 'wardCd', 'mctpvCd'] },
    { title: 'Collateral Description', fields: ['cltrDsc'] },
  ],
  searchOptions: [
    { value: 'CIC_CD', label: 'CIC Code' },
    { value: 'CUS_NUM', label: 'Customer No.' },
    { value: 'CRD_CLT_CD', label: 'Credit Collateral Code' },
    { value: 'DBTR_NM', label: 'Customer Name' },
    { value: 'FNST_BRNCH_NM', label: 'Credit Institution Branch Name' },
  ],
};
