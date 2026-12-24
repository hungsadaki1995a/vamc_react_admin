// CIC Data Management (VPA04010001 / VPA04010002 / VPA040100P02 / P03): Integrated Form sheet definitions.
// One definition per sheet (debt, collateral asset) drives the list columns, the register/edit popup and the detail
// popup, so the three stay in the same order as the Integrated Form.

export type CicSheet = 'debt' | 'collateral';

export type CicFieldType = 'text' | 'number' | 'date' | 'select';

/** List masking (list only; the detail popup shows the stored value). */
export type CicMask = 'code' | 'id' | 'tax' | 'phone' | 'name' | 'address' | 'region';

export interface CicField {
  label: string;
  /** Label in the popups when it differs from the list column name. */
  formLabel?: string;
  /** List column width (design). */
  width: number;
  type?: CicFieldType;
  /** Select options (list sheet values). */
  options?: string[];
  /** Required when its section is shown (* marked, E01). */
  required?: boolean;
  mask?: CicMask;
}

/** One CIC row: `no` is auto-numbered, every Integrated Form value is kept as displayed (DD-MM-YYYY, VND mil.). */
export interface CicRecord {
  id: string;
  no: number;
  values: Record<string, string>;
}

/** List header tree: a field key, or a header group over its children. */
export type CicColumnNode = string | { title: string; children: CicColumnNode[] };

export interface CicSection {
  /** Detail popup title. */
  title: string;
  /** Register/edit popup title, when it differs (e.g. "… (when Customer Type is Individual)"). */
  formTitle?: string;
  fields: string[];
  /** Shown only when this returns true (Customer Type / Collateral Type Code areas). */
  when?: (values: Record<string, string>) => boolean;
}

export interface CicSheetConfig {
  sheet: CicSheet;
  fields: Record<string, CicField>;
  /** Duplicate key (C01 overwrite), required and read only in edit mode. */
  keyFields: string[];
  columns: CicColumnNode[];
  sections: CicSection[];
  searchOptions: { value: string; label: string }[];
}

export const INDIVIDUAL = 'Individual';
export const CORPORATE = 'Corporate';

const DEBT_GRADES = ['Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5'];
const BRANCH_CODES = ['01201002', '01201003', '01202001', '01310001'];

/** Customer columns shared by both sheets (Customer Information group of the Integrated Form). */
const CUSTOMER_FIELDS: Record<string, CicField> = {
  no: { label: 'No.', width: 80, type: 'number' },
  cicCd: { label: 'CIC Code', width: 97, mask: 'code' },
  custNo: { label: 'Customer No.', width: 118, mask: 'code' },
  custNm: { label: 'Customer Name', width: 132, mask: 'name' },
  custTp: {
    label: 'Customer Type (Individual/Corporate)',
    width: 255,
    type: 'select',
    options: [INDIVIDUAL, CORPORATE],
  },
  citizenId: { label: 'Citizen ID No.', width: 127, required: true, mask: 'id' },
  idIssueDt: { label: 'Issue Date', width: 99, type: 'date' },
  idIssuer: { label: 'Issuing Authority', width: 135 },
  taxCd: { label: 'Tax Code', width: 97, required: true, mask: 'tax' },
  estbDt: { label: 'Establishment Date', width: 150, type: 'date' },
  empCnt: { label: 'Number of Employees', width: 165, type: 'number' },
  charterCap: { label: 'Charter Capital (VND mil.)', width: 186, type: 'number' },
  repNm: { label: 'Representative Name', width: 162, required: true, mask: 'name' },
  repCitizenId: { label: 'Representative Citizen ID No.', width: 204, required: true, mask: 'id' },
  repIssueDt: { label: 'Issue Date', width: 99, type: 'date' },
  repIssuer: { label: 'Issuing Authority', width: 135 },
  entTp: {
    label: 'Enterprise Type',
    width: 129,
    type: 'select',
    options: [
      'State-owned Enterprise',
      'Limited Liability Company',
      'Joint Stock Company',
      'Private Enterprise',
    ],
  },
  phone: { label: 'Phone Number', width: 125, mask: 'phone' },
};

const isIndividual = (values: Record<string, string>) => values.custTp === INDIVIDUAL;
const isCorporate = (values: Record<string, string>) => values.custTp === CORPORATE;

const CUSTOMER_COLUMNS: CicColumnNode[] = [
  'no',
  'cicCd',
  'custNo',
  'custNm',
  'custTp',
  { title: 'Individual', children: ['citizenId', 'idIssueDt', 'idIssuer'] },
  {
    title: 'Corporate',
    children: [
      'taxCd',
      'estbDt',
      'empCnt',
      'charterCap',
      'repNm',
      'repCitizenId',
      'repIssueDt',
      'repIssuer',
    ],
  },
  'entTp',
  'phone',
];

const CUSTOMER_SECTIONS: CicSection[] = [
  {
    title: 'Customer Information',
    fields: ['no', 'cicCd', 'custNo', 'custNm', 'custTp', 'entTp', 'phone'],
  },
  {
    title: 'Customer Information - Individual',
    formTitle: 'Customer Information - Individual (when Customer Type is Individual)',
    fields: ['citizenId', 'idIssueDt', 'idIssuer'],
    when: isIndividual,
  },
  {
    title: 'Customer Information - Corporate',
    formTitle: 'Customer Information - Corporate (when Customer Type is Corporate)',
    fields: [
      'taxCd',
      'estbDt',
      'empCnt',
      'charterCap',
      'repNm',
      'repCitizenId',
      'repIssueDt',
      'repIssuer',
    ],
    when: isCorporate,
  },
];

const CREDIT_INSTITUTION_FIELDS: Record<string, CicField> = {
  branchCd: {
    label: 'Credit Institution Branch Code',
    width: 210,
    type: 'select',
    options: BRANCH_CODES,
    required: true,
  },
  branchNm: { label: 'Credit Institution Branch Name', width: 213 },
  reportDt: { label: 'Report Date', width: 108, type: 'date' },
};

// ── Debt sheet (VPA04010001 Debt tab, 50 columns) ────────────────────────────

export const DEBT_SHEET: CicSheetConfig = {
  sheet: 'debt',
  fields: {
    ...CUSTOMER_FIELDS,
    district: { label: 'District', width: 82, required: true },
    province: { label: 'Province/City', width: 116, required: true },
    addr: { label: 'Detailed Address', width: 137, required: true, mask: 'address' },
    ciAction: { label: 'Actions Taken by Credit Institution', width: 234 },
    bizStatus: { label: 'Business Status', width: 130 },
    coopAttitude: { label: 'Cooperation Attitude', width: 158 },
    ...CREDIT_INSTITUTION_FIELDS,
    loanCtrtNo: { label: 'Loan Contract No.', width: 143, required: true },
    cltrStatus: { label: 'Collateral Asset Status', width: 168 },
    assumAgrNo: { label: 'Debt Assumption Agreement No.', width: 226, required: true },
    disbDt: { label: 'Loan Disbursement Date', width: 180, type: 'date' },
    assumEndDt: { label: 'Debt Assumption Agreement End Date', width: 259, type: 'date' },
    creditTermCd: { label: 'Credit Term Code', width: 147 },
    creditExtTp: {
      label: 'Credit Extension Type',
      width: 164,
      type: 'select',
      options: ['Loan', 'Discount', 'Guarantee', 'Finance Lease'],
    },
    lendingMethod: {
      label: 'Lending Method',
      width: 133,
      type: 'select',
      options: ['Per-loan Lending', 'Credit Line Lending', 'Installment Lending'],
    },
    currencyCd: {
      label: 'Currency Code',
      width: 126,
      type: 'select',
      options: ['VND', 'USD', 'EUR'],
    },
    outstanding: {
      label: 'Outstanding Debt in Original Currency (VND mil.)',
      width: 315,
      type: 'number',
    },
    interestRate: { label: 'Interest Rate', width: 112, type: 'number' },
    internalClass: {
      label: 'Internal Debt Classification',
      width: 192,
      type: 'select',
      options: DEBT_GRADES,
    },
    cicClass: {
      label: 'Debt Classification after CIC Reference',
      width: 260,
      type: 'select',
      options: DEBT_GRADES,
    },
    overduePrin: { label: 'Actual Overdue Principal (VND mil.)', width: 239, type: 'number' },
    prinOverdueDt: { label: 'Principal Overdue Date', width: 170, type: 'date' },
    overdueInt: { label: 'Actual Overdue Interest (VND mil.)', width: 234, type: 'number' },
    intOverdueDt: { label: 'Interest Overdue Date', width: 164, type: 'date' },
    reschedCnt: { label: 'Repayment Rescheduling Count', width: 222, type: 'number' },
    reschedPrin: { label: 'Rescheduled Principal Amount (VND mil.)', width: 273, type: 'number' },
    reschedInt: { label: 'Rescheduled Interest Amount (VND mil.)', width: 268, type: 'number' },
    purposeSector: {
      label: 'Loan Purpose by Economic Sector',
      width: 234,
      type: 'select',
      options: [
        'Real Estate Business',
        'Manufacturing',
        'Trade and Services',
        'Agriculture',
        'Consumption',
      ],
    },
    purposeField: {
      label:
        'Loan Purpose by Field: Real estate investment/business, Living/consumption, Securities investment',
      formLabel: 'Loan Purpose by Field',
      width: 601,
      type: 'select',
      options: ['Real estate investment/business', 'Living/consumption', 'Securities investment'],
    },
    purposeDesc: { label: 'Loan Purpose Description', width: 186 },
  },
  keyFields: ['branchCd', 'loanCtrtNo', 'assumAgrNo'],
  columns: [
    {
      title: 'Customer Information',
      children: [
        ...CUSTOMER_COLUMNS,
        { title: 'Address', children: ['district', 'province', 'addr'] },
        'ciAction',
        'bizStatus',
        'coopAttitude',
      ],
    },
    {
      title: 'Debt Information',
      children: [
        'branchCd',
        'branchNm',
        'reportDt',
        'loanCtrtNo',
        'cltrStatus',
        'assumAgrNo',
        'disbDt',
        'assumEndDt',
        'creditTermCd',
        'creditExtTp',
        'lendingMethod',
        'currencyCd',
        'outstanding',
        'interestRate',
        'internalClass',
        'cicClass',
        'overduePrin',
        'prinOverdueDt',
        'overdueInt',
        'intOverdueDt',
        'reschedCnt',
        'reschedPrin',
        'reschedInt',
        'purposeSector',
        'purposeField',
        'purposeDesc',
      ],
    },
  ],
  sections: [
    ...CUSTOMER_SECTIONS,
    { title: 'Address', fields: ['district', 'province', 'addr'] },
    {
      title: 'Credit Institution Handling Status',
      fields: ['ciAction', 'bizStatus', 'coopAttitude'],
    },
    {
      title: 'Debt Information - Credit Institution',
      fields: ['branchCd', 'branchNm', 'reportDt'],
    },
    {
      title: 'Debt Information - Credit',
      fields: [
        'loanCtrtNo',
        'cltrStatus',
        'assumAgrNo',
        'disbDt',
        'assumEndDt',
        'creditTermCd',
        'creditExtTp',
        'lendingMethod',
        'currencyCd',
        'outstanding',
        'interestRate',
        'internalClass',
        'cicClass',
      ],
    },
    {
      title: 'Debt Information - Overdue, Rescheduling',
      fields: [
        'overduePrin',
        'prinOverdueDt',
        'overdueInt',
        'intOverdueDt',
        'reschedCnt',
        'reschedPrin',
        'reschedInt',
      ],
    },
    {
      title: 'Debt Information - Loan Purpose',
      fields: ['purposeSector', 'purposeField', 'purposeDesc'],
    },
  ],
  searchOptions: [
    { value: 'cicCd', label: 'CIC Code' },
    { value: 'custNo', label: 'Customer No.' },
    { value: 'loanCtrtNo', label: 'Loan Contract No.' },
    { value: 'custNm', label: 'Customer Name' },
    { value: 'branchNm', label: 'Credit Institution Branch Name' },
  ],
};

// ── Collateral asset sheet (VPA04010001 Collateral Asset tab, 61 columns) ────

export const REAL_ESTATE = 'Real Estate';
export const VEHICLES = 'Vehicles';
export const MACHINERY = 'Machinery/Equipment';
export const SECURITIES = 'Securities';
export const PROPERTY_RIGHTS = 'Property Rights';

const collateralType = (type: string) => (values: Record<string, string>) => values.cltrTp === type;

export const COLLATERAL_SHEET: CicSheetConfig = {
  sheet: 'collateral',
  fields: {
    ...CUSTOMER_FIELDS,
    custAddr: { label: 'Address', width: 104, mask: 'region' },
    ...CREDIT_INSTITUTION_FIELDS,
    cltrCd: { label: 'Credit Collateral Code', width: 164, required: true },
    cltrTp: {
      label: 'Collateral Type Code',
      width: 158,
      type: 'select',
      options: [REAL_ESTATE, VEHICLES, MACHINERY, SECURITIES, PROPERTY_RIGHTS],
    },
    reTp: {
      label: 'Detailed Real Estate Asset Type',
      width: 219,
      type: 'select',
      options: ['Residential Land', 'Agricultural Land', 'Apartment', 'House and Land'],
    },
    reUse: {
      label: 'Purpose of Use',
      width: 127,
      type: 'select',
      options: ['Residence', 'Business', 'Production'],
    },
    area: { label: 'Area (㎡)', width: 94, type: 'number' },
    lng: { label: 'Longitude', width: 97, type: 'number' },
    lat: { label: 'Latitude', width: 86, type: 'number' },
    imgPath: { label: 'Collateral Asset Image Path', width: 196 },
    vehTp: {
      label: 'Vehicle Type',
      width: 114,
      type: 'select',
      options: ['Car', 'Truck', 'Motorcycle', 'Ship'],
    },
    vehDetailTp: { label: 'Detailed Vehicle Type', width: 162 },
    vehUse: {
      label: 'Vehicle Purpose of Use',
      width: 171,
      type: 'select',
      options: ['Personal', 'Business', 'Transport'],
    },
    vehBrand: { label: 'Brand', width: 80 },
    vehLoad: { label: 'Load Capacity', width: 121 },
    vehYear: { label: 'Year of Manufacture', width: 155, type: 'number' },
    vehPlace: { label: 'Place of Manufacture', width: 160 },
    mchTp: {
      label: 'Machinery/Equipment Type',
      width: 196,
      type: 'select',
      options: [
        'Production Line',
        'Construction Machinery',
        'Medical Equipment',
        'Other Equipment',
      ],
    },
    mchUse: {
      label: 'Machinery/Equipment Purpose of Use',
      width: 254,
      type: 'select',
      options: ['Production', 'Business', 'Other'],
    },
    mchYear: { label: 'Year of Manufacture', width: 155, type: 'number' },
    mchPlace: { label: 'Place of Manufacture', width: 160 },
    secTp: {
      label: 'Securities Type',
      width: 127,
      type: 'select',
      options: ['Shares', 'Bonds', 'Fund Certificates'],
    },
    rightTp: {
      label: 'Receivable/Property Right Origin Type',
      width: 256,
      type: 'select',
      options: ['Receivables', 'Land Use Rights', 'Contract Rights', 'Other Property Rights'],
    },
    totalValue: { label: 'Total Collateral Value (VND mil.)', width: 219, type: 'number' },
    loanValue: {
      label: 'Collateral Value for Customer Loan (VND mil.)',
      width: 296,
      type: 'number',
    },
    appraisedValue: { label: 'Latest Appraised Value (VND mil.)', width: 231, type: 'number' },
    appraisalAgency: { label: 'Appraisal Agency', width: 139 },
    appraisalDt: { label: 'Appraisal Date', width: 123, type: 'date' },
    ctrtNo: { label: 'Credit Contract No.', width: 149, required: true },
    jointBranchCd: {
      label: 'Other Credit Institution Branch Code Receiving Joint Collateral',
      width: 391,
    },
    jointBranchNm: { label: 'Credit Institution Branch Name Using Joint Collateral', width: 336 },
    jointCustNo: { label: 'Joint Collateral Customer No.', width: 205 },
    jointCustNm: { label: 'Joint Asset Customer Name', width: 199 },
    ownerNm: { label: 'Asset Owner Name', width: 150, mask: 'name' },
    locAddr: { label: 'Detailed Address', width: 137 },
    ward: { label: 'Ward/Commune', width: 133 },
    locProvince: { label: 'Province/City', width: 116 },
    notarStatus: {
      label: 'Notarization Status',
      width: 149,
      type: 'select',
      options: ['Notarized', 'Not Notarized'],
    },
    securedReg: {
      label: 'Secured Transaction Registration',
      width: 228,
      type: 'select',
      options: ['Registered', 'Not Registered'],
    },
    ownership: {
      label: 'Owned by Borrower or Third Party',
      width: 233,
      type: 'select',
      options: ['Owned by Borrower', 'Owned by Third Party'],
    },
    cltrDesc: { label: 'Collateral Description', width: 190 },
  },
  keyFields: ['branchCd', 'cltrCd', 'ctrtNo'],
  columns: [
    { title: 'Customer Information', children: [...CUSTOMER_COLUMNS, 'custAddr'] },
    {
      title: 'Collateral Asset Information',
      children: [
        'branchCd',
        'branchNm',
        'reportDt',
        'cltrCd',
        'cltrTp',
        { title: REAL_ESTATE, children: ['reTp', 'reUse', 'area', 'lng', 'lat', 'imgPath'] },
        {
          title: VEHICLES,
          children: [
            'vehTp',
            'vehDetailTp',
            'vehUse',
            'vehBrand',
            'vehLoad',
            'vehYear',
            'vehPlace',
          ],
        },
        { title: MACHINERY, children: ['mchTp', 'mchUse', 'mchYear', 'mchPlace'] },
        { title: SECURITIES, children: ['secTp'] },
        { title: PROPERTY_RIGHTS, children: ['rightTp'] },
        'totalValue',
        'loanValue',
        'appraisedValue',
        'appraisalAgency',
        'appraisalDt',
        'ctrtNo',
        'jointBranchCd',
        'jointBranchNm',
        'jointCustNo',
        'jointCustNm',
        'ownerNm',
        { title: 'Address', children: ['locAddr', 'ward', 'locProvince'] },
        'notarStatus',
        'securedReg',
        'ownership',
        'cltrDesc',
      ],
    },
  ],
  sections: [
    ...CUSTOMER_SECTIONS,
    { title: 'Customer Address', fields: ['custAddr'] },
    { title: 'Credit Institution', fields: ['branchCd', 'branchNm', 'reportDt'] },
    { title: 'Collateral Basics', fields: ['cltrCd', 'cltrTp', 'ctrtNo'] },
    {
      title: REAL_ESTATE,
      formTitle: 'Real Estate (when Collateral Type Code is Real Estate)',
      fields: ['reTp', 'reUse', 'area', 'lng', 'lat', 'imgPath'],
      when: collateralType(REAL_ESTATE),
    },
    {
      title: VEHICLES,
      formTitle: 'Vehicles (when Collateral Type Code is Vehicles)',
      fields: ['vehTp', 'vehDetailTp', 'vehUse', 'vehBrand', 'vehLoad', 'vehYear', 'vehPlace'],
      when: collateralType(VEHICLES),
    },
    {
      title: MACHINERY,
      formTitle: 'Machinery/Equipment (when Collateral Type Code is Machinery/Equipment)',
      fields: ['mchTp', 'mchUse', 'mchYear', 'mchPlace'],
      when: collateralType(MACHINERY),
    },
    {
      title: SECURITIES,
      formTitle: 'Securities (when Collateral Type Code is Securities)',
      fields: ['secTp'],
      when: collateralType(SECURITIES),
    },
    {
      title: PROPERTY_RIGHTS,
      formTitle: 'Property Rights (when Collateral Type Code is Property Rights)',
      fields: ['rightTp'],
      when: collateralType(PROPERTY_RIGHTS),
    },
    {
      title: 'Collateral Value',
      fields: ['totalValue', 'loanValue', 'appraisedValue', 'appraisalAgency', 'appraisalDt'],
    },
    {
      title: 'Joint Collateral',
      fields: ['jointBranchCd', 'jointBranchNm', 'jointCustNo', 'jointCustNm'],
    },
    { title: 'Ownership, Rights', fields: ['ownerNm', 'notarStatus', 'securedReg', 'ownership'] },
    { title: 'Collateral Location', fields: ['locAddr', 'ward', 'locProvince'] },
    { title: 'Collateral Description', fields: ['cltrDesc'] },
  ],
  searchOptions: [
    { value: 'cicCd', label: 'CIC Code' },
    { value: 'custNo', label: 'Customer No.' },
    { value: 'cltrCd', label: 'Credit Collateral Code' },
    { value: 'custNm', label: 'Customer Name' },
    { value: 'branchNm', label: 'Credit Institution Branch Name' },
  ],
};

export const CIC_SHEETS: Record<CicSheet, CicSheetConfig> = {
  debt: DEBT_SHEET,
  collateral: COLLATERAL_SHEET,
};
