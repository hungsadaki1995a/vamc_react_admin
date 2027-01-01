// Collateral Asset Management (VPA04030001 / VPA040300P01 / VPA040300P02): the items of the register/edit and detail
// popups. One definition drives both. Keys are the API field names; labels are `npl.collateral.fields.<key>`.

export type CollateralFieldType = 'text' | 'number' | 'amount' | 'date' | 'select';

export interface CollateralField {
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
  cltrAstCd: {},
  crdCltCd: { max: 50 },
  lonCtrNum: { max: 100 },
  cltrCtrtNo: { max: 25 },
  ctrtDt: { type: 'date' },
  branchCd: {},
  branchNm: {},
  cltrAstNm: { max: 500 },
  cltrAstEngNm: { max: 500 },
  cltrAstSttsCd: {},

  cltTypCd: { type: 'select' },
  cltrAstLclsfCd: { type: 'select' },
  cltrAstTypeCd: { type: 'select' },
  cltrAstClsfCd: { type: 'select' },
  cltrAstDtlClsfCd: { type: 'select' },
  usePrpDsc: { max: 500 },
  curStsDsc: { max: 500, full: true },

  totCltAmt: { type: 'amount', vnd: true },
  cltrScpAmt: { type: 'amount' },
  rcntCltrWrthAmt: { type: 'amount' },
  aprAgcNam: { max: 200 },
  aprDt: { type: 'date' },
  loanTtmEvlAmt: { type: 'amount' },
  expcDspslAmt: { type: 'amount', vnd: true },
  acinspYn: { type: 'select' },
  acinspDt: { type: 'date', full: true },

  ownNam: { max: 100 },
  ownTypCd: { type: 'select' },
  cltrAstLglSttsCd: { type: 'select' },
  cltrAstLglSttsEtcCn: { max: 1000, full: true },
  cltrAplcnScpCn: { max: 1000, full: true },
  notarYn: { type: 'select' },
  cltrRghtStngRegYn: { type: 'select' },
  jointBranch: {},
  jointCustomer: {},

  mctpvCd: { type: 'select' },
  distCd: { type: 'select' },
  ladr: { type: 'number', max: 20, full: true },
  daddr: { max: 200, full: true },
  lat: {},
  lng: {},

  vhcUseDsc: { max: 200 },
  mkrNm: { max: 100 },
  loadWght: { max: 10 },
  wgtUntCd: { type: 'select' },
  mchUseDsc: { max: 200 },
  mnftrYr: { type: 'number', max: 4 },
  mnftrNtnNm: { max: 100 },

  cltrAstBscCn: { max: 1000 },
  cltrAstBscEngCn: { max: 1000 },
  cltrAstDtlCn: { max: 4000 },
  cltrAstDtlEngCn: { max: 4000 },
} satisfies Record<string, CollateralField>;

export type CollateralFieldKey = keyof typeof COLLATERAL_FIELDS;

/** Locale key of an item's label. */
export const collateralLabelKey = <K extends CollateralFieldKey>(key: K) =>
  `npl.collateral.fields.${key}` as const;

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
