import dayjs from 'dayjs';
import type { ParseKeys } from 'i18next';
import type { OcrDocType, OcrFields, OcrIdSubtype } from '@/api/common/ocr-api';
import type { OcrDocument } from '@/features/npl/_shared/ocr-box';
import i18n from '@/lib/i18n';
import { isoDate, ocrNumber, ocrSystem, ocrText } from '@/features/npl/_shared/ocr-result';

// Register / Edit Member (VPA030100P01): values read from the membership application (Form 01), an ID document,
// the ID document of the legal representative or a business registration certificate → form values.

export const MEMBER_OCR_SCREEN = 'VPA030100P01';

/** Member type of the server: P individual, F foreigner, O organization. */
export type MemberOcrType = 'P' | 'F' | 'O';
/** Upload sections of the popup a read document can be attached to. */
export type MemberOcrSection = 'id' | 'corp' | 'agent';

/**
 * Documents the popup reads for a member type; the first one is what the banner attached before reading existed (ID
 * document of a person, business registration of an organization). The contact person of an organization has an ID
 * of their own only when the legal representative did not apply in person. The labels are in the current language.
 */
export function memberOcrDocuments(type: MemberOcrType, selfApplied: boolean): OcrDocument[] {
  const form01: OcrDocument = {
    docType: 'FORM_01',
    label: i18n.t('member.form.ocr.membershipApplication'),
  };
  if (type === 'F') return [{ docType: 'ID_CARD', label: i18n.t('member.form.passport') }, form01];
  if (type === 'P')
    return [{ docType: 'ID_CARD', label: i18n.t('member.form.ocr.idDocument') }, form01];
  return [
    { docType: 'BUSINESS_REGISTRATION', label: i18n.t('member.form.ocr.businessRegistration') },
    form01,
    { docType: 'LGL_RPRSV_ID_CARD', label: i18n.t('member.form.ocr.legalRepId') },
    ...(selfApplied
      ? []
      : [{ docType: 'ID_CARD', label: i18n.t('member.form.ocr.contactPersonId') } as OcrDocument]),
  ];
}

/**
 * Section a read document is stored in. The application form and the ID of the legal representative have no
 * document slot on a member: they are read only.
 */
export function memberOcrSection(
  type: MemberOcrType,
  docType: OcrDocType,
): MemberOcrSection | undefined {
  if (docType === 'ID_CARD') return type === 'O' ? 'agent' : 'id';
  return type === 'O' && docType === 'BUSINESS_REGISTRATION' ? 'corp' : undefined;
}

/** Document read when a file is uploaded in a section itself. */
export const SECTION_DOCUMENT: Record<'id' | 'corp', OcrDocType> = {
  id: 'ID_CARD',
  corp: 'BUSINESS_REGISTRATION',
};

/** A foreigner registers with a passport only. */
export function memberOcrSubtype(type: MemberOcrType, picked: OcrIdSubtype): OcrIdSubtype {
  return type === 'F' ? 'PSPT' : picked;
}

type LabelKey = Extract<ParseKeys, `member.${string}`>;

type Kind = 'text' | 'date' | 'code' | 'phone' | 'capital' | 'gender' | 'idType' | 'documentType';

interface Item {
  /** Form field; an address is `[field, part]`. */
  path: string | [string, 'mctpvCd' | 'distCd' | 'daddr'];
  kind: Kind;
  /** Keys of the label: the field, after its section when the form has several of them. */
  label: LabelKey[];
}

const labelOf = (item: Item) => item.label.map((key) => i18n.t(key)).join(': ');

const ID_TYPES = ['CCCD', 'CMND', 'PSPT'];
const GENDERS = ['M', 'F'];
const LEGAL_DOCUMENT_TYPES = ['B', 'I'];

/** One block of ID document items. `prefix` names the OCR fields, `field` the form fields. */
function idItems(prefix: string, field: string, section?: LabelKey): Record<string, Item> {
  const label = (key: LabelKey): LabelKey[] => (section ? [section, key] : [key]);
  const name = (text: string) =>
    field ? `${field}${text}` : text[0].toLowerCase() + text.slice(1);
  return {
    [`${prefix}UII_SE_CD`]: {
      path: field ? `${field}IdType` : 'idCardType',
      kind: 'idType',
      label: label('member.form.idCardType'),
    },
    [`${prefix}UII_NO`]: {
      path: name('IdNumber'),
      kind: 'text',
      label: label('member.form.idCardNumber'),
    },
    [`${prefix}UII_ISSU_INST_NM`]: {
      path: name('IssuingAuthority'),
      kind: 'text',
      label: label('member.form.issuingAuthority'),
    },
    [`${prefix}UII_ISSU_DMY`]: {
      path: name('IssueDate'),
      kind: 'date',
      label: label('member.form.issueDate'),
    },
    [`${prefix}UII_EXPRY_DMY`]: {
      path: name('ExpiryDate'),
      kind: 'date',
      label: label('member.form.expiryDate'),
    },
  };
}

function addressItems(
  names: [province: string, ward: string, detail: string],
  field: string,
  section: LabelKey,
): Record<string, Item> {
  return {
    [names[0]]: {
      path: [field, 'mctpvCd'],
      kind: 'code',
      label: [section, 'member.form.provinceCity'],
    },
    [names[1]]: { path: [field, 'distCd'], kind: 'code', label: [section, 'member.form.district'] },
    [names[2]]: {
      path: [field, 'daddr'],
      kind: 'text',
      label: [section, 'member.form.detailedAddress'],
    },
  };
}

const CONTACT: Record<string, Item> = {
  MBR_TELNO: { path: 'phone', kind: 'phone', label: ['member.columns.phone'] },
  MBR_FAX_NO: { path: 'fax', kind: 'phone', label: ['member.form.faxNumber'] },
};

/** Individual and foreigner. */
const PERSON: Record<string, Item> = {
  ...CONTACT,
  MBR_EML_ADDR: { path: 'email', kind: 'text', label: ['member.form.emailAddress'] },
  MBR_NM: { path: 'fullName', kind: 'text', label: ['member.form.fullName'] },
  BRDT: { path: 'dateOfBirth', kind: 'date', label: ['member.form.dateOfBirth'] },
  MBR_GNDR: { path: 'gender', kind: 'gender', label: ['member.form.gender'] },
  NTN_CD: { path: 'nationality', kind: 'code', label: ['member.form.nationality'] },
  ...idItems('', ''),
  ...addressItems(['MCTPV_CD', 'DIST_CD', 'MBR_DADDR1'], 'resAddr', 'member.form.address'),
  ...addressItems(
    ['ORGNL_MCTPV_CD', 'ORGNL_DIST_CD', 'ORGNL_MBR_DADDR1'],
    'origAddr',
    'member.form.placeOfOrigin',
  ),
};

/** Organization: the company, its legal representative and the fax of the application form. */
const ORGANIZATION: Record<string, Item> = {
  MBR_FAX_NO: CONTACT.MBR_FAX_NO,
  CORP_NM: { path: 'companyName', kind: 'text', label: ['member.columns.companyName'] },
  TEQCP: { path: 'charterCapital', kind: 'capital', label: ['member.form.charterCapital'] },
  LGL_DCMNT_SE_CD: {
    path: 'legalDocType',
    kind: 'documentType',
    label: ['member.form.legalDocumentType'],
  },
  CDI_MST_NO: { path: 'mstNo', kind: 'text', label: ['member.form.enterpriseCode'] },
  CDI_ISSU_INST_NM: {
    path: 'corpIssuingAuthority',
    kind: 'text',
    label: ['member.form.ocr.company', 'member.form.issuingAuthority'],
  },
  CDI_ISSU_DMY: {
    path: 'corpIssueDate',
    kind: 'date',
    label: ['member.form.ocr.company', 'member.form.issueDate'],
  },
  ...addressItems(
    ['CORP_MCTPV_CD', 'CORP_DIST_CD', 'CORP_DADDR'],
    'corpAddr',
    'member.form.ocr.headOffice',
  ),
  LGL_RPRSV_NM: {
    path: 'legalRepName',
    kind: 'text',
    label: ['member.form.ocr.legalRep', 'member.form.fullName'],
  },
  LGL_RPRSV_PIC_NM: {
    path: 'legalRepPosition',
    kind: 'text',
    label: ['member.form.ocr.legalRep', 'member.form.position'],
  },
  ...idItems('LGL_RPRSV_', 'legalRep', 'member.form.ocr.legalRep'),
  ...addressItems(
    ['LGL_RPRSV_MCTPV_CD', 'LGL_RPRSV_DIST_CD', 'LGL_RPRSV_DADDR'],
    'legalRepAddr',
    'member.form.ocr.legalRep',
  ),
};

/** Organization: ID document of the contact person. */
const CONTACT_PERSON: Record<string, Item> = {
  MBR_NM: {
    path: 'agentName',
    kind: 'text',
    label: ['member.form.ocr.contactPerson', 'member.form.fullName'],
  },
  ...idItems('', 'agent', 'member.form.ocr.contactPerson'),
  ...addressItems(
    ['MCTPV_CD', 'DIST_CD', 'MBR_DADDR1'],
    'agentAddr',
    'member.form.ocr.contactPerson',
  ),
};

function itemsOf(type: MemberOcrType, docType: OcrDocType): Record<string, Item> {
  if (type === 'O') return docType === 'ID_CARD' ? CONTACT_PERSON : ORGANIZATION;
  if (type === 'P') {
    // Vietnamese by definition
    const { NTN_CD: _nationality, ...items } = PERSON;
    return items;
  }
  // A foreigner has one address (in Vietnam or overseas) and no place of origin
  return Object.fromEntries(Object.entries(PERSON).filter(([name]) => !name.startsWith('ORGNL_')));
}

/** Label of each recognized value that has a field on the form of this member type. */
export function memberOcrLabels(type: MemberOcrType, docType: OcrDocType): Record<string, string> {
  return Object.fromEntries(
    Object.entries(itemsOf(type, docType)).map(([name, item]) => [name, labelOf(item)]),
  );
}

interface MemberOcrContext {
  type: MemberOcrType;
  docType: OcrDocType;
  /** Foreigner with an overseas address: the address of the form is one line of text. */
  overseas: boolean;
  /** Codes the Nationality select of a foreigner offers. */
  nationalities: readonly string[];
  /**
   * ID types that must stay as chosen: the uploaded files sit in the slots of that type (a passport is one file, a
   * card has two sides). Keyed by form field (`idCardType`, `agentIdType`).
   */
  lockedIdTypes: readonly string[];
  /** ID types chosen on the form, by form field. */
  idTypes: Record<string, string | undefined>;
  /** Provinces chosen on the form, by address field. */
  provinces: Record<string, string | undefined>;
}

export interface MemberOcrResult {
  /** `form.setFieldsValue` patch; dates are dayjs values, addresses partial objects. */
  values: Record<string, unknown>;
  /** Number of form values in the patch. */
  filled: number;
  /** Labels of values that were read but could not be placed as they are. */
  undecided: string[];
}

export function memberOcrValues(
  fields: OcrFields | undefined,
  context: MemberOcrContext,
): MemberOcrResult {
  const values: Record<string, unknown> = {};
  const undecided: string[] = [];
  let filled = 0;
  const put = (path: Item['path'], value: unknown) => {
    filled += 1;
    if (typeof path === 'string') values[path] = value;
    else values[path[0]] = { ...(values[path[0]] as object | undefined), [path[1]]: value };
  };

  for (const [name, item] of Object.entries(itemsOf(context.type, context.docType))) {
    const value = read(fields, name, item, context, undecided);
    if (value !== undefined) put(item.path, value);
  }

  for (const [field, address] of Object.entries(values)) {
    if (!field.endsWith('Addr')) continue;
    const part = address as { mctpvCd?: string; distCd?: string };
    // A ward belongs to its province: without the province it is not used, under a new province the old one goes
    if (part.distCd && !part.mctpvCd && !context.provinces[field]) {
      delete part.distCd;
      filled -= 1;
    }
    if (part.mctpvCd && part.mctpvCd !== context.provinces[field] && !part.distCd)
      part.distCd = undefined;
  }
  // The overseas address is one line: the detail line goes there, province and ward have no place
  if (context.type === 'F' && context.overseas && values.resAddr) {
    const { daddr } = values.resAddr as { daddr?: string };
    filled -= Object.values(values.resAddr).filter((part) => part !== undefined).length;
    delete values.resAddr;
    if (daddr) put('overseasAddress', daddr);
  }
  // A place of origin of its own: "same as residence" would overwrite it
  if (values.origAddr) values.sameAsResidence = false;
  return { values, filled, undecided };
}

function read(
  fields: OcrFields | undefined,
  name: string,
  item: Item,
  context: MemberOcrContext,
  undecided: string[],
): unknown {
  switch (item.kind) {
    case 'date': {
      const iso = isoDate(fields, name);
      return iso ? dayjs(iso, 'YYYY-MM-DD') : undefined;
    }
    case 'code': {
      const code = ocrSystem(fields, name);
      if (name !== 'NTN_CD' || !code || context.nationalities.includes(code)) return code;
      undecided.push(labelOf(item));
      return undefined;
    }
    case 'phone': {
      // The form keeps the country code apart: a number written with "+" is entered by hand
      const digits = ocrSystem(fields, name);
      if (!digits || /^\d{8,15}$/.test(digits)) return digits;
      undecided.push(labelOf(item));
      return undefined;
    }
    case 'capital':
      return ocrNumber(fields, name)?.split('.')[0];
    case 'gender':
      return oneOf(ocrText(fields, name), GENDERS);
    case 'documentType':
      return oneOf(ocrText(fields, name), LEGAL_DOCUMENT_TYPES);
    case 'idType': {
      const field = item.path as string;
      const type = oneOf(ocrText(fields, name), ID_TYPES);
      if (!type || type === context.idTypes[field]) return undefined;
      // A foreigner registers with a passport only
      if (context.type !== 'F' && !context.lockedIdTypes.includes(field)) return type;
      undecided.push(labelOf(item));
      return undefined;
    }
    default:
      return ocrText(fields, name);
  }
}

const oneOf = (value: string | undefined, allowed: readonly string[]) =>
  value && allowed.includes(value) ? value : undefined;
