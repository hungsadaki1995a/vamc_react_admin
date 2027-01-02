import type { OcrDocType, OcrFields, OcrScreenId } from '@/api/common/ocr-api';
import { filled, ocrCode, ocrNumber, ocrSystem, ocrText } from '@/features/npl/_shared/ocr-result';
import type { Contact } from './application-contact';

// Register / Edit popups of the three brokerage applications: values read from the paper application form (Form 15
// purchase, Form 04 sale, Form 17 consulting) → popup values.

export type ApplicationOcrKind = 'purchase' | 'sale' | 'consulting';

export const APPLICATION_OCR: Record<
  ApplicationOcrKind,
  { screenId: OcrScreenId; docType: OcrDocType; label: string; price?: string }
> = {
  purchase: { screenId: 'VPA050101P01', docType: 'FORM_15', label: 'Form 15', price: 'PRP_PRC' },
  sale: { screenId: 'VPA050102P01', docType: 'FORM_04', label: 'Form 04', price: 'PRP_DSPSL_PRC' },
  consulting: { screenId: 'VPA050103P01', docType: 'FORM_17', label: 'Form 17' },
};

export type ApplicationCurrency = 'VND' | 'USD';
const CURRENCIES: readonly ApplicationCurrency[] = ['VND', 'USD'];
const PURPOSE_MAX = 3000;
const ADDRESS_MAX = 500;

export interface ApplicationOcrValues {
  /** Member code as printed: the member is looked up before it is selected. */
  memberCode?: string;
  currency?: ApplicationCurrency;
  /** Desired price as a plain number in text. */
  price?: string;
  /** Consulting: purpose of the request. */
  purpose?: string;
  /** Phone and address of the applicant, for an offline application being edited. */
  contact: Contact;
}

export function applicationOcrValues(
  fields: OcrFields | undefined,
  kind: ApplicationOcrKind,
  /** Currency of the popup before reading. */
  current: ApplicationCurrency,
): ApplicationOcrValues {
  const currency = ocrCode(fields, 'CRNC_CD', CURRENCIES) as ApplicationCurrency | undefined;
  const priceField = APPLICATION_OCR[kind].price;
  const number = priceField ? ocrNumber(fields, priceField) : undefined;
  const [whole, decimals] = number?.split('.') ?? [];
  // VND has no decimals, other currencies two
  const price =
    number && (currency ?? current) !== 'VND' && decimals
      ? `${whole}.${decimals.slice(0, 2)}`
      : whole || undefined;
  const phone = ocrSystem(fields, 'MBR_TELNO');
  const province = ocrSystem(fields, 'MCTPV_CD');
  const ward = ocrSystem(fields, 'DIST_CD');
  return {
    memberCode: ocrText(fields, 'MBR_NO'),
    currency,
    price,
    purpose:
      kind === 'consulting'
        ? ocrText(fields, 'CNSLT_DMND_PRPS_CN')?.slice(0, PURPOSE_MAX)
        : undefined,
    contact: filled<Contact>({
      // The popup keeps the country code apart: a number written with "+" is entered by hand
      telNo: phone && /^\d{6,15}$/.test(phone) ? phone : undefined,
      // The address needs both levels
      mctpvCd: province && ward ? province : undefined,
      distCd: province && ward ? ward : undefined,
      adrDtl: ocrText(fields, 'MBR_DADDR1')?.slice(0, ADDRESS_MAX),
    }),
  };
}
