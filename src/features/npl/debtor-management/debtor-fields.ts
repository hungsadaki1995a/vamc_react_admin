// Debtor Management (VPA04040001 / VPA040400P01 / VPA040400P02): the items of the register/edit and detail popups. One
// definition drives both, so labels stay the same. Keys are the request field names.

export type DebtorFieldType = 'text' | 'amount' | 'date' | 'select';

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
  /** TODO(schema): the server does not store this item yet: `-` in the detail, disabled in the form. */
  unavailable?: boolean;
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

  uiiNo: { label: 'Citizen ID No.', max: 50 },
  uiiIssuDt: { label: 'Issue Date', type: 'date' },
  uiiIssuInstNm: { label: 'Issuing Authority', max: 200 },
  phone: { label: 'Phone Number', unavailable: true },
  mctpvCd: { label: 'Province / City', type: 'select' },
  distCd: { label: 'District', type: 'select' },
  daddr: { label: 'Detailed Address', max: 300, full: true },
  dbtrCrdntAttGrdNo: { label: 'Cooperation Attitude', type: 'select' },
  entSalsSttsYn: { label: 'Business Status', type: 'select' },
  actTknCd: { label: 'Actions Taken by Credit Institution', type: 'select', full: true },

  entShpCd: { label: 'Enterprise Type', type: 'select' },
  brno: { label: 'Tax Code', max: 50 },
  establishedDt: { label: 'Establishment Date', unavailable: true },
  employees: { label: 'Number of Employees', unavailable: true },
  cptl: { label: 'Charter Capital', type: 'amount' },
  repNm: { label: 'Representative Name', unavailable: true },
  repIdNo: { label: 'Representative Citizen ID No.', unavailable: true },
  repIdIssuDt: { label: 'Representative ID Issue Date', unavailable: true },
  repIdIssuInstNm: { label: 'Representative ID Issuing Authority', unavailable: true, full: true },
} as const satisfies Record<string, DebtorField>;

export type DebtorFieldKey = keyof typeof DEBTOR_FIELDS;

const ID_FIELDS: DebtorFieldKey[] = ['uiiNo', 'uiiIssuDt', 'uiiIssuInstNm'];
const CONTACT_FIELDS: DebtorFieldKey[] = [
  'phone',
  'mctpvCd',
  'distCd',
  'daddr',
  'dbtrCrdntAttGrdNo',
  'entSalsSttsYn',
  'actTknCd',
];

/** "Identity, Contact": the citizen ID items belong to individuals. */
export const identityFields = (corporate: boolean): DebtorFieldKey[] =>
  corporate ? CONTACT_FIELDS : [...ID_FIELDS, ...CONTACT_FIELDS];

export const CORPORATE_FIELDS: DebtorFieldKey[] = [
  'entShpCd',
  'brno',
  'establishedDt',
  'employees',
  'cptl',
  'repNm',
  'repIdNo',
  'repIdIssuDt',
  'repIdIssuInstNm',
];
