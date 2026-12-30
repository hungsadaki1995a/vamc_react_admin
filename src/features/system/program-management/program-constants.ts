import i18n from '@/lib/i18n';
import type { ProgramType } from '@/api/system/program-screen-api';
import { ALL } from '@/config/sys-constants';

/** Type radio of the popup: Page (default) / Popup. */
export const getProgramTypeOptions = (): { value: ProgramType; label: string }[] => [
  { value: 'PAGE', label: i18n.t('system.page') },
  { value: 'POPUP', label: i18n.t('system.popup') },
];

/** Type filter: All (default) / Page / Popup. */
export const getProgramTypeFilterOptions = (): { value: '' | ProgramType; label: string }[] => [
  { value: ALL, label: i18n.t('common.all') },
  ...getProgramTypeOptions(),
];

export const programTypeLabel = (value?: string) =>
  getProgramTypeOptions().find((o) => o.value === value)?.label ?? value ?? '-';
