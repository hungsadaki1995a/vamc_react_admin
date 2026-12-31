import i18n from '@/lib/i18n';
// Constants shared by the System Operation Management screens (Figma v0.8).

/** Fixed list size of every v0.8 list ("Fixed 20 items per page"). */
export const SYS_PAGE_SIZE = 20;

/** Page size of the code master lists (Common Code groups, Region Code provinces, Finance Code institutions);
 * also the server maximum (PageRequest @Max(100)). */
export const SYS_CODE_PAGE_SIZE = 100;

/** Display formats of the v0.8 design. */
export const SYS_DATE_FORMAT = 'DD-MM-YYYY';
export const SYS_DATETIME_FORMAT = 'DD-MM-YYYY HH:mm';
export const SYS_DATETIME_SEC_FORMAT = 'DD-MM-YYYY HH:mm:ss';

/** Date param formats the backend accepts (varies per endpoint — check the DTO). */
export const API_DATE_ISO = 'YYYY-MM-DD';
export const API_DATE_DMY = 'DD/MM/YYYY';

export type YesNo = 'Y' | 'N';

/** Select value for "All": empty string, dropped from the query by `cleanParams`. */
export const ALL = '';

/** Use filter select: All (default) / Active / Inactive. */
export const getUseYnFilterOptions = (): { value: '' | YesNo; label: string }[] => [
  { value: ALL, label: i18n.t('common.all') },
  { value: 'Y', label: i18n.t('common.active') },
  { value: 'N', label: i18n.t('common.inactive') },
];

/** Use radio of the register/edit popups: Active (default) / Inactive. */
export const getUseYnRadioOptions = (): { value: YesNo; label: string }[] => [
  { value: 'Y', label: i18n.t('common.active') },
  { value: 'N', label: i18n.t('common.inactive') },
];
