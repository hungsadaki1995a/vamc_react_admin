import type { ParseKeys } from 'i18next';
import type { CicSearchType, CicSheet } from '@/api/npl/cic-api';

// CIC Data Management (VPA04010001 / VPA04010002 / VPA040100P02 / P03): Integrated Form sheet definitions.
// One definition per sheet (debt, collateral asset) drives the list columns, the register/edit popup and the detail
// popup, so the three stay in the same order as the Integrated Form. Field keys are the server's field names.
// Texts are locale keys (`npl.cic.*`), translated where they are rendered.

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
  labelKey: ParseKeys;
}

export interface CicField {
  labelKey: ParseKeys;
  /** Label in the popups when it differs from the list column name. */
  formLabelKey?: ParseKeys;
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
export type CicColumnNode = string | { titleKey: ParseKeys; children: CicColumnNode[] };

export interface CicSection {
  /** Detail popup title. */
  titleKey: ParseKeys;
  /** Register/edit popup title, when it differs (e.g. "… (when Customer Type is Individual)"). */
  formTitleKey?: ParseKeys;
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
  searchOptions: { value: CicSearchType; labelKey: ParseKeys }[];
}

const INDIVIDUAL = 'P';
const CORPORATE = 'O';

const CUSTOMER_TYPES: CicOption[] = [
  { value: INDIVIDUAL, labelKey: 'npl.cic.options.individual' },
  { value: CORPORATE, labelKey: 'npl.cic.options.corporate' },
];
const COLLATERAL_STATUSES: CicOption[] = [
  { value: 'Y', labelKey: 'npl.cic.options.secured' },
  { value: 'N', labelKey: 'npl.cic.options.unsecured' },
];
const NOTARIZATIONS: CicOption[] = [
  { value: 'Y', labelKey: 'npl.cic.options.notarized' },
  { value: 'N', labelKey: 'npl.cic.options.notNotarized' },
];
const REGISTRATIONS: CicOption[] = [
  { value: 'Y', labelKey: 'npl.cic.options.registered' },
  { value: 'N', labelKey: 'npl.cic.options.notRegistered' },
];

/** Customer columns shared by both sheets (Customer Information group of the Integrated Form). */
const CUSTOMER_FIELDS: Record<string, CicField> = {
  rowNo: { labelKey: 'npl.cic.fields.no', width: 80, type: 'readonly' },
  cicCd: { labelKey: 'npl.cic.fields.cicCode', width: 97, max: 20 },
  crdtrDbtrCd: { labelKey: 'npl.cic.fields.customerNo', width: 118, max: 100 },
  dbtrNm: { labelKey: 'npl.cic.fields.customerName', width: 132, max: 200 },
  dbtrTypeCd: {
    labelKey: 'npl.cic.fields.customerType',
    width: 255,
    type: 'option',
    options: CUSTOMER_TYPES,
  },
  cccdNo: { labelKey: 'npl.cic.fields.citizenIdNo', width: 127, max: 50, required: true },
  uiiIssuDmy: { labelKey: 'npl.cic.fields.issueDate', width: 99, type: 'date' },
  uiiIssuInstNm: { labelKey: 'npl.cic.fields.issuer', width: 135, max: 200 },
  brno: { labelKey: 'npl.cic.fields.taxCode', width: 97, max: 50, required: true },
  estbDmy: { labelKey: 'npl.cic.fields.establishmentDate', width: 150, type: 'date' },
  empCnt: { labelKey: 'npl.cic.fields.employeeCount', width: 165, type: 'count' },
  chtrCptlAmt: { labelKey: 'npl.cic.fields.charterCapital', width: 186, type: 'amount' },
  rprNm: { labelKey: 'npl.cic.fields.representativeName', width: 162, max: 200, required: true },
  rprIdNo: { labelKey: 'npl.cic.fields.representativeIdNo', width: 204, max: 50, required: true },
  rprIdIssuDmy: { labelKey: 'npl.cic.fields.issueDate', width: 99, type: 'date' },
  rprIdIssuInstNm: { labelKey: 'npl.cic.fields.issuer', width: 135, max: 200 },
  entShpCd: {
    labelKey: 'npl.cic.fields.enterpriseType',
    width: 129,
    type: 'code',
    group: 'CIC_ENT_SHP_CD',
  },
  telNo: { labelKey: 'npl.cic.fields.phoneNumber', width: 125, max: 30 },
};

const isIndividual = (values: CicValues) => values.dbtrTypeCd === INDIVIDUAL;
const isCorporate = (values: CicValues) => values.dbtrTypeCd === CORPORATE;

const CUSTOMER_COLUMNS: CicColumnNode[] = [
  'rowNo',
  'cicCd',
  'crdtrDbtrCd',
  'dbtrNm',
  'dbtrTypeCd',
  { titleKey: 'npl.cic.sections.individual', children: ['cccdNo', 'uiiIssuDmy', 'uiiIssuInstNm'] },
  {
    titleKey: 'npl.cic.sections.corporate',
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
    titleKey: 'npl.cic.sections.customer',
    fields: ['rowNo', 'cicCd', 'crdtrDbtrCd', 'dbtrNm', 'dbtrTypeCd', 'entShpCd', 'telNo'],
  },
  {
    titleKey: 'npl.cic.sections.customerIndividual',
    formTitleKey: 'npl.cic.sections.customerIndividualForm',
    fields: ['cccdNo', 'uiiIssuDmy', 'uiiIssuInstNm'],
    when: isIndividual,
  },
  {
    titleKey: 'npl.cic.sections.customerCorporate',
    formTitleKey: 'npl.cic.sections.customerCorporateForm',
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
    labelKey: 'npl.cic.fields.branchCode',
    width: 210,
    type: 'branch',
    required: true,
  },
  fnstBrnchNm: { labelKey: 'npl.cic.fields.branchName', width: 213, type: 'readonly' },
  rptDmy: { labelKey: 'npl.cic.fields.reportDate', width: 108, type: 'date' },
};

// ── Debt sheet (VPA04010001 Debt tab, 50 columns) ────────────────────────────

export const DEBT_SHEET: CicSheetConfig = {
  sheet: 'debt',
  idField: 'cicDebtRowId',
  fields: {
    ...CUSTOMER_FIELDS,
    dbtrTypeCd: { ...CUSTOMER_FIELDS.dbtrTypeCd, required: true },
    distCd: { labelKey: 'npl.cic.fields.district', width: 82, type: 'ward', required: true },
    mctpvCd: {
      labelKey: 'npl.cic.fields.provinceCity',
      width: 116,
      type: 'province',
      required: true,
    },
    daddr: { labelKey: 'npl.cic.fields.detailedAddress', width: 137, max: 300, required: true },
    actTknCd: {
      labelKey: 'npl.cic.fields.actionsTaken',
      width: 234,
      type: 'code',
      group: 'CIC_NPL_PRCS_CD',
    },
    entSalsSttsYn: {
      labelKey: 'npl.cic.fields.businessStatus',
      width: 130,
      type: 'code',
      group: 'ENT_SALS_STTS_YN',
    },
    dbtrCrdntAttGrdNo: {
      labelKey: 'npl.cic.fields.cooperationAttitude',
      width: 158,
      type: 'code',
      group: 'DBTR_CRDNT_ATT_GRD_NO',
    },
    ...CREDIT_INSTITUTION_FIELDS,
    loanCtrtNo: { labelKey: 'npl.cic.fields.loanContractNo', width: 143, max: 100, required: true },
    cltrAstSttsCd: {
      labelKey: 'npl.cic.fields.collateralStatus',
      width: 168,
      type: 'option',
      options: COLLATERAL_STATUSES,
    },
    daaNum: { labelKey: 'npl.cic.fields.debtAgreementNo', width: 226, max: 100, required: true },
    loanDsbrDmy: { labelKey: 'npl.cic.fields.disbursementDate', width: 180, type: 'date' },
    daaEndDmy: { labelKey: 'npl.cic.fields.debtAgreementEndDate', width: 259, type: 'date' },
    crdTrmCd: {
      labelKey: 'npl.cic.fields.creditTermCode',
      width: 147,
      type: 'code',
      group: 'CIC_CRDT_TRM_CD',
    },
    crdExtCd: {
      labelKey: 'npl.cic.fields.creditExtensionType',
      width: 164,
      type: 'code',
      group: 'CIC_CRDT_EXTSN_SE_CD',
    },
    lndMthCd: {
      labelKey: 'npl.cic.fields.lendingMethod',
      width: 133,
      type: 'code',
      group: 'CIC_LEND_MTHD_CD',
    },
    crncCd: { labelKey: 'npl.cic.fields.currencyCode', width: 126, type: 'code', group: 'CRNC_CD' },
    prnBlnc: {
      labelKey: 'npl.cic.fields.outstandingDebt',
      width: 315,
      type: 'amount',
    },
    lonInrRat: { labelKey: 'npl.cic.fields.interestRate', width: 112, type: 'decimal' },
    bndClsfGrdCd: {
      labelKey: 'npl.cic.fields.internalDebtClass',
      width: 192,
      type: 'code',
      group: 'BND_CLSF_GRD_CD',
    },
    cicClsCd: {
      labelKey: 'npl.cic.fields.cicDebtClass',
      width: 260,
      type: 'code',
      group: 'CIC_CLSF_GRD_CD',
    },
    ovdPrnAmt: { labelKey: 'npl.cic.fields.overduePrincipal', width: 239, type: 'amount' },
    prnOvdDmy: { labelKey: 'npl.cic.fields.principalOverdueDate', width: 170, type: 'date' },
    ovdIntAmt: { labelKey: 'npl.cic.fields.overdueInterest', width: 234, type: 'amount' },
    intOvdDmy: { labelKey: 'npl.cic.fields.interestOverdueDate', width: 164, type: 'date' },
    rstCnt: { labelKey: 'npl.cic.fields.reschedulingCount', width: 222, type: 'count' },
    rstPrnAmt: { labelKey: 'npl.cic.fields.rescheduledPrincipal', width: 273, type: 'amount' },
    rstIntAmt: { labelKey: 'npl.cic.fields.rescheduledInterest', width: 268, type: 'amount' },
    prpIndCd: {
      labelKey: 'npl.cic.fields.purposeSector',
      width: 234,
      type: 'code',
      group: 'CIC_ECNM_INDST_CD',
    },
    prpSctCd: {
      labelKey: 'npl.cic.fields.purposeFieldFull',
      formLabelKey: 'npl.cic.fields.purposeField',
      width: 601,
      type: 'code',
      group: 'CIC_LOAN_PRPS_FLD_CD',
    },
    prpDsc: { labelKey: 'npl.cic.fields.purposeDescription', width: 186, max: 500 },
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
      titleKey: 'npl.cic.sections.customer',
      children: [
        ...CUSTOMER_COLUMNS,
        { titleKey: 'npl.cic.sections.address', children: ['distCd', 'mctpvCd', 'daddr'] },
        'actTknCd',
        'entSalsSttsYn',
        'dbtrCrdntAttGrdNo',
      ],
    },
    {
      titleKey: 'npl.cic.sections.debt',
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
    { titleKey: 'npl.cic.sections.address', fields: ['distCd', 'mctpvCd', 'daddr'] },
    {
      titleKey: 'npl.cic.sections.handlingStatus',
      fields: ['actTknCd', 'entSalsSttsYn', 'dbtrCrdntAttGrdNo'],
    },
    {
      titleKey: 'npl.cic.sections.debtInstitution',
      fields: ['fnstBrnchCd', 'fnstBrnchNm', 'rptDmy'],
    },
    {
      titleKey: 'npl.cic.sections.debtCredit',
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
      titleKey: 'npl.cic.sections.debtOverdue',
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
      titleKey: 'npl.cic.sections.debtPurpose',
      fields: ['prpIndCd', 'prpSctCd', 'prpDsc'],
    },
  ],
  searchOptions: [
    { value: 'CIC_CD', labelKey: 'npl.cic.fields.cicCode' },
    { value: 'CUS_NUM', labelKey: 'npl.cic.fields.customerNo' },
    { value: 'LOAN_CTRT_NO', labelKey: 'npl.cic.fields.loanContractNo' },
    { value: 'DBTR_NM', labelKey: 'npl.cic.fields.customerName' },
    { value: 'FNST_BRNCH_NM', labelKey: 'npl.cic.fields.branchName' },
  ],
};

// ── Collateral asset sheet (VPA04010001 Collateral Asset tab, 61 columns) ────

export const REAL_ESTATE = 'npl.cic.sections.realEstate';
export const VEHICLES = 'npl.cic.sections.vehicles';
export const MACHINERY = 'npl.cic.sections.machinery';
export const SECURITIES = 'npl.cic.sections.securities';
export const PROPERTY_RIGHTS = 'npl.cic.sections.propertyRights';

/** Asset area of a CIC collateral type code (`CIC_CLTR_TYPE_CD`); undefined = a type without its own fields. */
export function collateralArea(code = ''): ParseKeys | undefined {
  if (code === '100' || code.startsWith('2')) return SECURITIES;
  if (code.startsWith('302')) return MACHINERY;
  if (code.startsWith('306')) return VEHICLES;
  if (code.startsWith('4') || code === '601') return REAL_ESTATE;
  if (code.startsWith('5') || code === '602') return PROPERTY_RIGHTS;
  return undefined;
}

const collateralType = (area: ParseKeys) => (values: CicValues) =>
  collateralArea(values.cltTypCd) === area;

export const COLLATERAL_SHEET: CicSheetConfig = {
  sheet: 'collateral',
  idField: 'cicCltrRowId',
  fields: {
    ...CUSTOMER_FIELDS,
    custAddr: { labelKey: 'npl.cic.fields.address', width: 104, max: 300 },
    ...CREDIT_INSTITUTION_FIELDS,
    crdCltCd: {
      labelKey: 'npl.cic.fields.creditCollateralCode',
      width: 164,
      max: 50,
      required: true,
    },
    cltTypCd: {
      labelKey: 'npl.cic.fields.collateralTypeCode',
      width: 158,
      type: 'code',
      group: 'CIC_CLTR_TYPE_CD',
      required: true,
    },
    reAstTypeCd: {
      labelKey: 'npl.cic.fields.realEstateType',
      width: 219,
      type: 'code',
      group: 'LAND_AST_CLSF_CD',
    },
    landUsePrpsCd: {
      labelKey: 'npl.cic.fields.landUsePurpose',
      width: 127,
      type: 'code',
      group: 'LAND_USE_PRPS_CD',
    },
    areaVal: { labelKey: 'npl.cic.fields.area', width: 94, type: 'amount' },
    longitude: { labelKey: 'npl.cic.fields.longitude', width: 97, type: 'decimal' },
    latitude: { labelKey: 'npl.cic.fields.latitude', width: 86, type: 'decimal' },
    cltrImgPath: { labelKey: 'npl.cic.fields.imagePath', width: 196, max: 500 },
    vhclTypeCd: {
      labelKey: 'npl.cic.fields.vehicleType',
      width: 114,
      type: 'code',
      group: 'TRNS_MNS_CLSF_CD',
    },
    vhclDtlTypeCd: {
      labelKey: 'npl.cic.fields.vehicleDetailType',
      width: 162,
      type: 'code',
      group: 'VHCL_DTL_CLSF_CD',
    },
    vhclPrps: { labelKey: 'npl.cic.fields.vehiclePurpose', width: 171, max: 200 },
    vhclBrand: { labelKey: 'npl.cic.fields.brand', width: 80, max: 100 },
    vhclLoadCap: { labelKey: 'npl.cic.fields.loadCapacity', width: 121, max: 50 },
    vhclMfgYr: { labelKey: 'npl.cic.fields.manufactureYear', width: 155, type: 'digits', max: 4 },
    vhclMfgCntry: { labelKey: 'npl.cic.fields.manufacturePlace', width: 160, max: 100 },
    mchnTypeCd: {
      labelKey: 'npl.cic.fields.machineryType',
      width: 196,
      type: 'code',
      group: 'MCHN_EQPM_CLSF_CD',
    },
    mchnPrps: { labelKey: 'npl.cic.fields.machineryPurpose', width: 254, max: 200 },
    mchnMfgYr: { labelKey: 'npl.cic.fields.manufactureYear', width: 155, type: 'digits', max: 4 },
    mchnMfgCntry: { labelKey: 'npl.cic.fields.manufacturePlace', width: 160, max: 100 },
    scrtTypeCd: {
      labelKey: 'npl.cic.fields.securitiesType',
      width: 127,
      type: 'code',
      group: 'MSCRT_CLSF_CD',
    },
    prptRghtTypeCd: {
      labelKey: 'npl.cic.fields.propertyRightType',
      width: 256,
      type: 'code',
      group: 'BND_CLM_RGHT_CLSF_CD',
    },
    totCltAmt: { labelKey: 'npl.cic.fields.totalCollateralValue', width: 219, type: 'amount' },
    loanCltAmt: {
      labelKey: 'npl.cic.fields.loanCollateralValue',
      width: 296,
      type: 'amount',
    },
    rcntCltrWrthAmt: { labelKey: 'npl.cic.fields.appraisedValue', width: 231, type: 'amount' },
    aprAgncNm: { labelKey: 'npl.cic.fields.appraisalAgency', width: 139, max: 200 },
    aprDmy: { labelKey: 'npl.cic.fields.appraisalDate', width: 123, type: 'date' },
    lonCtrNum: {
      labelKey: 'npl.cic.fields.creditContractNo',
      width: 149,
      max: 100,
      required: true,
    },
    shrdFnstBrnchCd: {
      labelKey: 'npl.cic.fields.jointBranchCode',
      width: 391,
      type: 'digits',
      max: 15,
    },
    shrdFnstBrnchNm: {
      labelKey: 'npl.cic.fields.jointBranchName',
      width: 336,
      max: 200,
    },
    shrdCusNum: { labelKey: 'npl.cic.fields.jointCustomerNo', width: 205, max: 100 },
    shrdCusNm: { labelKey: 'npl.cic.fields.jointCustomerName', width: 199, max: 200 },
    ownNm: { labelKey: 'npl.cic.fields.ownerName', width: 150, max: 200 },
    cltrDaddr: { labelKey: 'npl.cic.fields.detailedAddress', width: 137, max: 300 },
    wardCd: { labelKey: 'npl.cic.fields.ward', width: 133, type: 'ward' },
    mctpvCd: { labelKey: 'npl.cic.fields.provinceCity', width: 116, type: 'province' },
    notarYn: {
      labelKey: 'npl.cic.fields.notarizationStatus',
      width: 149,
      type: 'option',
      options: NOTARIZATIONS,
    },
    cltrRghtStngRegYn: {
      labelKey: 'npl.cic.fields.securedRegistration',
      width: 228,
      type: 'option',
      options: REGISTRATIONS,
    },
    ownTypeCd: {
      labelKey: 'npl.cic.fields.ownerType',
      width: 233,
      type: 'code',
      group: 'OWN_TYP_CD',
    },
    cltrDsc: { labelKey: 'npl.cic.fields.collateralDescription', width: 190, max: 4000 },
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
    { titleKey: 'npl.cic.sections.customer', children: [...CUSTOMER_COLUMNS, 'custAddr'] },
    {
      titleKey: 'npl.cic.sections.collateral',
      children: [
        'fnstBrnchCd',
        'fnstBrnchNm',
        'rptDmy',
        'crdCltCd',
        'cltTypCd',
        {
          titleKey: REAL_ESTATE,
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
          titleKey: VEHICLES,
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
        { titleKey: MACHINERY, children: ['mchnTypeCd', 'mchnPrps', 'mchnMfgYr', 'mchnMfgCntry'] },
        { titleKey: SECURITIES, children: ['scrtTypeCd'] },
        { titleKey: PROPERTY_RIGHTS, children: ['prptRghtTypeCd'] },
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
        { titleKey: 'npl.cic.sections.address', children: ['cltrDaddr', 'wardCd', 'mctpvCd'] },
        'notarYn',
        'cltrRghtStngRegYn',
        'ownTypeCd',
        'cltrDsc',
      ],
    },
  ],
  sections: [
    ...CUSTOMER_SECTIONS,
    { titleKey: 'npl.cic.sections.customerAddress', fields: ['custAddr'] },
    {
      titleKey: 'npl.cic.sections.creditInstitution',
      fields: ['fnstBrnchCd', 'fnstBrnchNm', 'rptDmy'],
    },
    {
      titleKey: 'npl.cic.sections.collateralBasics',
      fields: ['crdCltCd', 'cltTypCd', 'lonCtrNum'],
    },
    {
      titleKey: REAL_ESTATE,
      formTitleKey: 'npl.cic.sections.realEstateForm',
      fields: ['reAstTypeCd', 'landUsePrpsCd', 'areaVal', 'longitude', 'latitude', 'cltrImgPath'],
      when: collateralType(REAL_ESTATE),
    },
    {
      titleKey: VEHICLES,
      formTitleKey: 'npl.cic.sections.vehiclesForm',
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
      titleKey: MACHINERY,
      formTitleKey: 'npl.cic.sections.machineryForm',
      fields: ['mchnTypeCd', 'mchnPrps', 'mchnMfgYr', 'mchnMfgCntry'],
      when: collateralType(MACHINERY),
    },
    {
      titleKey: SECURITIES,
      formTitleKey: 'npl.cic.sections.securitiesForm',
      fields: ['scrtTypeCd'],
      when: collateralType(SECURITIES),
    },
    {
      titleKey: PROPERTY_RIGHTS,
      formTitleKey: 'npl.cic.sections.propertyRightsForm',
      fields: ['prptRghtTypeCd'],
      when: collateralType(PROPERTY_RIGHTS),
    },
    {
      titleKey: 'npl.cic.sections.collateralValue',
      fields: ['totCltAmt', 'loanCltAmt', 'rcntCltrWrthAmt', 'aprAgncNm', 'aprDmy'],
    },
    {
      titleKey: 'npl.cic.sections.jointCollateral',
      fields: ['shrdFnstBrnchCd', 'shrdFnstBrnchNm', 'shrdCusNum', 'shrdCusNm'],
    },
    {
      titleKey: 'npl.cic.sections.ownership',
      fields: ['ownNm', 'notarYn', 'cltrRghtStngRegYn', 'ownTypeCd'],
    },
    { titleKey: 'npl.cic.sections.collateralLocation', fields: ['cltrDaddr', 'wardCd', 'mctpvCd'] },
    { titleKey: 'npl.cic.sections.collateralDescription', fields: ['cltrDsc'] },
  ],
  searchOptions: [
    { value: 'CIC_CD', labelKey: 'npl.cic.fields.cicCode' },
    { value: 'CUS_NUM', labelKey: 'npl.cic.fields.customerNo' },
    { value: 'CRD_CLT_CD', labelKey: 'npl.cic.fields.creditCollateralCode' },
    { value: 'DBTR_NM', labelKey: 'npl.cic.fields.customerName' },
    { value: 'FNST_BRNCH_NM', labelKey: 'npl.cic.fields.branchName' },
  ],
};
