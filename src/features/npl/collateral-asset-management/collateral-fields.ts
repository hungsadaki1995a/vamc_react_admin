// Collateral Asset Management (VPA04030001 / VPA040300P01 / VPA040300P02): the items of the register/edit and detail
// popups. One definition drives both, so labels stay the same. Keys are the API field names.

export type CollateralFieldType = 'text' | 'number' | 'amount' | 'date' | 'select';

export interface CollateralField {
  label: string;
  /** Default `text`. */
  type?: CollateralFieldType;
  /** Server limit. */
  max?: number;
  /** A row of its own in both popups. */
  full?: boolean;
  /** Amount in VND whatever the currency of the asset. */
  vnd?: boolean;
}

export const COLLATERAL_FIELDS = {
  cltrAstCd: { label: 'Collateral Asset Code' },
  crdCltCd: { label: 'Credit Collateral Code', max: 50 },
  lonCtrNum: { label: 'Credit Contract No.', max: 100 },
  cltrCtrtNo: { label: 'Collateral Contract No.', max: 25 },
  ctrtDt: { label: 'Collateral Contract Date', type: 'date' },
  branchCd: { label: 'Credit Institution Branch Code' },
  branchNm: { label: 'Credit Institution Branch Name' },
  cltrAstNm: { label: 'Collateral Name', max: 500 },
  cltrAstEngNm: { label: 'Collateral Name (EN)', max: 500 },
  cltrAstSttsCd: { label: 'Collateral Asset Status' },

  cltTypCd: { label: 'Collateral Type Code', type: 'select' },
  cltrAstLclsfCd: { label: 'Collateral Category', type: 'select' },
  cltrAstTypeCd: { label: 'Collateral Type', type: 'select' },
  cltrAstClsfCd: { label: 'Collateral Sub-type', type: 'select' },
  cltrAstDtlClsfCd: { label: 'Collateral Detail Type', type: 'select' },
  usePrpDsc: { label: 'Purpose of Use', max: 500 },
  curStsDsc: { label: 'Current Status', max: 500, full: true },

  totCltAmt: { label: 'Total Collateral Value', type: 'amount', vnd: true },
  cltrScpAmt: { label: 'Collateral Value for Customer Loan', type: 'amount' },
  rcntCltrWrthAmt: { label: 'Latest Appraised Value', type: 'amount' },
  aprAgcNam: { label: 'Appraisal Agency', max: 200 },
  aprDt: { label: 'Appraisal Date', type: 'date' },
  loanTtmEvlAmt: { label: 'Collateral Value at Loan Time', type: 'amount' },
  expcDspslAmt: { label: 'Proposed Sale Price', type: 'amount', vnd: true },
  acinspYn: { label: 'Due Diligence', type: 'select' },
  acinspDt: { label: 'Due Diligence Date', type: 'date', full: true },

  ownNam: { label: 'Asset Owner Name', max: 100 },
  ownTypCd: { label: 'Owned by Borrower / Third Party', type: 'select' },
  cltrAstLglSttsCd: { label: 'Legal Status', type: 'select' },
  cltrAstLglSttsEtcCn: { label: 'Other Details', max: 1000, full: true },
  cltrAplcnScpCn: { label: 'Scope of Secured Obligation', max: 1000, full: true },
  notarYn: { label: 'Notarization Status', type: 'select' },
  cltrRghtStngRegYn: { label: 'Secured Transaction Registration', type: 'select' },
  jointBranch: { label: 'Joint Collateral Institution' },
  jointCustomer: { label: 'Joint Collateral Customer' },

  mctpvCd: { label: 'Province / City', type: 'select' },
  distCd: { label: 'Ward/Commune', type: 'select' },
  ladr: { label: 'Area (m²)', type: 'number', max: 20, full: true },
  daddr: { label: 'Detailed Address', max: 200, full: true },
  lat: { label: 'Latitude' },
  lng: { label: 'Longitude' },

  vhcUseDsc: { label: 'Vehicle Purpose of Use', max: 200 },
  mkrNm: { label: 'Brand', max: 100 },
  loadWght: { label: 'Load Capacity', max: 10 },
  wgtUntCd: { label: 'Weight Unit', type: 'select' },
  mchUseDsc: { label: 'Machinery/Equipment Purpose of Use', max: 200 },
  mnftrYr: { label: 'Year of Manufacture', type: 'number', max: 4 },
  mnftrNtnNm: { label: 'Place of Manufacture', max: 100 },

  cltrAstBscCn: { label: 'Summary Features', max: 1000 },
  cltrAstBscEngCn: { label: 'Summary Features (EN)', max: 1000 },
  cltrAstDtlCn: { label: 'Collateral Description', max: 4000 },
  cltrAstDtlEngCn: { label: 'Collateral Description (EN)', max: 4000 },
} satisfies Record<string, CollateralField>;

export type CollateralFieldKey = keyof typeof COLLATERAL_FIELDS;

export const CLASSIFICATION_FIELDS: CollateralFieldKey[] = [
  'cltTypCd',
  'cltrAstLclsfCd',
  'cltrAstTypeCd',
  'cltrAstClsfCd',
  'cltrAstDtlClsfCd',
  'usePrpDsc',
  'curStsDsc',
];

export const VALUE_FIELDS: CollateralFieldKey[] = [
  'totCltAmt',
  'cltrScpAmt',
  'rcntCltrWrthAmt',
  'aprAgcNam',
  'aprDt',
  'loanTtmEvlAmt',
  'expcDspslAmt',
  'acinspYn',
  'acinspDt',
];

export const LOCATION_FIELDS: CollateralFieldKey[] = [
  'mctpvCd',
  'distCd',
  'ladr',
  'daddr',
  'lat',
  'lng',
];
export const VEHICLE_FIELDS: CollateralFieldKey[] = [
  'vhcUseDsc',
  'mkrNm',
  'loadWght',
  'wgtUntCd',
  'mnftrYr',
  'mnftrNtnNm',
];
export const MACHINERY_FIELDS: CollateralFieldKey[] = ['mchUseDsc', 'mnftrYr', 'mnftrNtnNm'];
export const DESCRIPTION_FIELDS: CollateralFieldKey[] = [
  'cltrAstBscCn',
  'cltrAstBscEngCn',
  'cltrAstDtlCn',
  'cltrAstDtlEngCn',
];
