// Debtor Management (VPA04040001 / VPA040400P01 / VPA040400P02): the items of the register/edit and detail popups. One
// definition drives both, so labels stay the same. Keys are the request field names; the labels are
// `npl.debtor.fields.<key>`.

/** `count`: a whole number typed as digits. */
export type DebtorFieldType = 'text' | 'amount' | 'date' | 'select' | 'count';

export interface DebtorField {
  /** Default `text`. */
  type?: DebtorFieldType;
  /** Server limit. */
  max?: number;
  /** A row of its own in both popups. */
  full?: boolean;
  /** Has a ⓘ tooltip: text `npl.debtor.info.<item>`. */
  info?: boolean;
}

export const DEBTOR_FIELDS = {
  dbtrCd: {},
  dbtrTypeCd: { type: 'select' },
  dbtrNm: { max: 200 },
  dbtrEngNm: { max: 200 },
  crdtrDbtrCd: {
    max: 100,
    info: true,
  },
  cicCd: {
    max: 12,
    info: true,
  },

  uiiSeCd: { type: 'select', full: true },
  uiiNo: { max: 50 },
  uiiIssuDt: { type: 'date' },
  uiiIssuInstNm: { max: 200 },
  telNum: { max: 20 },
  mctpvCd: { type: 'select' },
  distCd: { type: 'select' },
  daddr: { max: 300, full: true },
  dbtrCrdntAttGrdNo: { type: 'select' },
  entSalsSttsYn: { type: 'select' },
  actTknCd: { type: 'select', full: true },

  entShpCd: { type: 'select' },
  brno: { max: 50 },
  fndDmy: { type: 'date' },
  empCnt: { type: 'count' },
  cptl: { type: 'amount' },
  rprNam: { max: 200 },
  rprIdn: { max: 50 },
  rprIssDmy: { type: 'date' },
  rprIssNam: { max: 200, full: true },
} as const satisfies Record<string, DebtorField>;

export type DebtorFieldKey = keyof typeof DEBTOR_FIELDS;

/** Items with a ⓘ. */
export type DebtorInfoKey = {
  [K in DebtorFieldKey]: (typeof DEBTOR_FIELDS)[K] extends { info: boolean } ? K : never;
}[DebtorFieldKey];
export const hasInfo = (key: DebtorFieldKey): key is DebtorInfoKey => 'info' in DEBTOR_FIELDS[key];

const ID_FIELDS: DebtorFieldKey[] = ['uiiSeCd', 'uiiNo', 'uiiIssuDt', 'uiiIssuInstNm'];
const CONTACT_FIELDS: DebtorFieldKey[] = [
  'telNum',
  'mctpvCd',
  'distCd',
  'daddr',
  'dbtrCrdntAttGrdNo',
  'entSalsSttsYn',
  'actTknCd',
];

/** "Identity, Contact": the ID items belong to individuals. */
export const identityFields = (corporate: boolean): DebtorFieldKey[] =>
  corporate ? CONTACT_FIELDS : [...ID_FIELDS, ...CONTACT_FIELDS];

export const CORPORATE_FIELDS: DebtorFieldKey[] = [
  'entShpCd',
  'brno',
  'fndDmy',
  'empCnt',
  'cptl',
  'rprNam',
  'rprIdn',
  'rprIssDmy',
  'rprIssNam',
];
