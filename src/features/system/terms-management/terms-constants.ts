import type { BadgeTone } from '@/components/common/sys-ui/SysListUi';
import type { TermsStatus } from '@/api/system/terms-api';

// Code groups (COM_CD) that drive the Terms Type and Status options and labels.
export const TERMS_TYPE_CODE_GROUP = 'TRMS_SE_CD';
export const TERMS_STATUS_CODE_GROUP = 'TRMS_STTS_CD';

export interface TermsOption<V extends string> {
  value: V;
  label: string;
}

/** Badge colour per status; a status code not listed here shows gray. */
export const TERMS_STATUS_TONE: Partial<Record<TermsStatus, BadgeTone>> = {
  SCHEDULED: 'orange',
  IN_EFFECT: 'blue',
  PREVIOUS: 'gray',
};

/** Label of a code; the raw value while the codes load or when it is unknown. */
export const codeLabel = (options: TermsOption<string>[], value?: string) =>
  options.find((o) => o.value === value)?.label ?? value ?? '-';
