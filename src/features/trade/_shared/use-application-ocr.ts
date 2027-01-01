import { useTranslation } from 'react-i18next';
import type { OcrJob } from '@/api/common/ocr-api';
import {
  ACTIVE_MEMBER_STATUS,
  FULL_MEMBER_GRADE,
  getMemberLookup,
} from '@/api/member/member-lookup-api';
import type { OcrApplied, OcrDocument } from '@/features/npl/_shared/ocr-box';
import { ocrReviewLabels } from '@/features/npl/_shared/ocr-result';
import type { Contact } from './application-contact';
import { APPLICATION_OCR, applicationOcrValues } from './application-ocr';
import type { ApplicationCurrency, ApplicationOcrKind } from './application-ocr';

/** What a popup lets the document fill: a value without a handler has no place there. */
interface ApplicationOcrOptions {
  kind: ApplicationOcrKind;
  currency: ApplicationCurrency;
  /** Register mode: selects the applicant. */
  onMember?: (mbrNo: string) => void;
  onCurrency?: (currency: ApplicationCurrency) => void;
  onPrice?: (price: string) => void;
  priceLabel?: string;
  onPurpose?: (purpose: string) => void;
  purposeLabel?: string;
  /** Offline application being edited: phone and address of the applicant. */
  onContact?: (contact: Contact) => void;
}

/** A member who may apply: active, and a Full Member for a sale application (same rule as Member Search). */
async function findApplicant(code: string, kind: ApplicationOcrKind): Promise<string | undefined> {
  try {
    const { data } = await getMemberLookup(code);
    const eligible =
      data?.mbrSttsCd === ACTIVE_MEMBER_STATUS &&
      (kind !== 'sale' || data.mbrGrdCd === FULL_MEMBER_GRADE);
    return eligible ? data.mbrNo : undefined;
  } catch {
    return undefined;
  }
}

/** Reading props of the "AI OCR Auto-fill" box of an application popup. */
export function useApplicationOcr(options: ApplicationOcrOptions) {
  const { t } = useTranslation();
  const { kind } = options;
  const { screenId, docType, label, price: priceField } = APPLICATION_OCR[kind];
  const documents: OcrDocument[] = [{ docType, label }];
  const memberLabel = t('trade.common.memberCode');
  const phoneLabel = t('trade.saleApplication.detail.details.phone');
  const addressLabel = t('trade.saleApplication.detail.details.address');

  const onValues = async (job: OcrJob): Promise<OcrApplied> => {
    const read = applicationOcrValues(job.fields, kind, options.currency);
    const labels: Record<string, string> = {};
    const check: string[] = [];
    let count = 0;

    if (options.onMember) {
      labels.MBR_NO = memberLabel;
      const mbrNo = read.memberCode ? await findApplicant(read.memberCode, kind) : undefined;
      if (mbrNo) {
        options.onMember(mbrNo);
        count += 1;
      } else if (read.memberCode) check.push(memberLabel);
    }
    if (options.onCurrency) {
      labels.CRNC_CD = t('trade.common.currency');
      if (read.currency) {
        options.onCurrency(read.currency);
        count += 1;
      }
    }
    if (options.onPrice && priceField && options.priceLabel) {
      labels[priceField] = options.priceLabel;
      if (read.price) {
        options.onPrice(read.price);
        count += 1;
      }
    }
    if (options.onPurpose && options.purposeLabel) {
      labels.CNSLT_DMND_PRPS_CN = options.purposeLabel;
      if (read.purpose) {
        options.onPurpose(read.purpose);
        count += 1;
      }
    }
    if (options.onContact) {
      labels.MBR_TELNO = phoneLabel;
      labels.MCTPV_CD = addressLabel;
      labels.DIST_CD = addressLabel;
      labels.MBR_DADDR1 = addressLabel;
      const filledContact = Object.keys(read.contact).length;
      if (filledContact > 0) {
        options.onContact(read.contact);
        count += filledContact;
      }
    }
    return {
      filled: count,
      check: [...new Set([...ocrReviewLabels(job, labels), ...check])],
    };
  };

  return { screenId, documents, onValues };
}
