import i18n from '@/lib/i18n';
import type { AccountStatus, EmpStatus } from '@/api/system/employee-api';

/** Employment status (COM_CD EMP_STTS_CD) in the design's order; Employed is the default. */
export const getEmpStatusOptions = (): { value: EmpStatus; label: string }[] => [
  { value: 'H', label: i18n.t('system.employed') },
  { value: 'L', label: i18n.t('system.onLeave') },
  { value: 'S', label: i18n.t('system.suspended') },
  { value: 'R', label: i18n.t('system.resigned') },
];

export const getEmpStatusLabel = (): Record<EmpStatus, string> =>
  Object.fromEntries(getEmpStatusOptions().map((option) => [option.value, option.label])) as Record<
    EmpStatus,
    string
  >;

export const getAccountStatusLabel = (): Record<AccountStatus, string> => ({
  ACTIVE: i18n.t('system.accountActive'),
  LOCKED: i18n.t('system.locked'),
});

/** Same patterns as the server DTOs (CreateEmpRequest / UpdateEmpRequest). */
export const EMP_NO_PATTERN = /^[a-zA-Z0-9_-]{3,10}$/;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MOBILE_PATTERN = /^\+?[0-9][0-9 .-]{7,18}[0-9]$/;
