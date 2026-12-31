// Debtor Management (VPA04040001 / VPA040400P01 / VPA040400P02): the items of the register/edit and detail popups. One
// definition drives both, so labels stay the same. Keys are the request field names.

/** `count`: a whole number typed as digits. */
export type DebtorFieldType = 'text' | 'amount' | 'date' | 'select' | 'count';

export interface DebtorField {
  label: string;
  /** Default `text`. */
  type?: DebtorFieldType;
  /** Server limit. */
  max?: number;
  /** A row of its own in both popups. */
  full?: boolean;
  /** Text of the ⓘ tooltip. */
  info?: string;
}

export const DEBTOR_FIELDS = {
  dbtrCd: { label: 'Debtor Code' },
  dbtrTypeCd: { label: 'Customer Type', type: 'select' },
  dbtrNm: { label: 'Customer Name', max: 200 },
  dbtrEngNm: { label: 'Customer Name (EN)', max: 200 },
  crdtrDbtrCd: {
    label: 'FI Customer No.',
    max: 100,
    info: 'Customer number assigned by the creditor financial institution',
  },
  cicCd: {
    label: 'CIC Customer No.',
    max: 12,
    info: 'Customer number assigned by the Credit Information Center (CIC)',
  },

  uiiSeCd: { label: 'ID Type', type: 'select', full: true },
  uiiNo: { label: 'ID No.', max: 50 },
  uiiIssuDt: { label: 'Issue Date', type: 'date' },
  uiiIssuInstNm: { label: 'Issuing Authority', max: 200 },
  telNum: { label: 'Phone Number', max: 20 },
  mctpvCd: { label: 'Province / City', type: 'select' },
  distCd: { label: 'District', type: 'select' },
  daddr: { label: 'Detailed Address', max: 300, full: true },
  dbtrCrdntAttGrdNo: { label: 'Cooperation Attitude', type: 'select' },
  entSalsSttsYn: { label: 'Business Status', type: 'select' },
  actTknCd: { label: 'Actions Taken by Credit Institution', type: 'select', full: true },

  entShpCd: { label: 'Enterprise Type', type: 'select' },
  brno: { label: 'Tax Code', max: 50 },
  fndDmy: { label: 'Establishment Date', type: 'date' },
  empCnt: { label: 'Number of Employees', type: 'count' },
  cptl: { label: 'Charter Capital', type: 'amount' },
  rprNam: { label: 'Representative Name', max: 200 },
  rprIdn: { label: 'Representative Citizen ID No.', max: 50 },
  rprIssDmy: { label: 'Representative ID Issue Date', type: 'date' },
  rprIssNam: { label: 'Representative ID Issuing Authority', max: 200, full: true },
} as const satisfies Record<string, DebtorField>;

export type DebtorFieldKey = keyof typeof DEBTOR_FIELDS;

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
