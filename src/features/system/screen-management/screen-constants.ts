import i18n from '@/lib/i18n';
import { ALL } from '@/config/sys-constants';
import { menuName } from '../_shared/menu-tree';
import type { ScreenItem, ScreenType } from '@/api/system/program-screen-api';

export type { ScreenType };

export const getScreenTypeOptions = (): { value: ScreenType; label: string }[] => [
  { value: 'W', label: i18n.t('system.web') },
  { value: 'A', label: i18n.t('system.admin') },
];

export const getScreenTypeFilterOptions = (): { value: '' | ScreenType; label: string }[] => [
  { value: ALL, label: i18n.t('common.all') },
  ...getScreenTypeOptions(),
];

export const getPopupOptions = () => [
  { value: 'Y', label: i18n.t('system.yes') },
  { value: 'N', label: i18n.t('system.noValue') },
];

/** Business (1Depth menu) name shown in the list. */
export function businessName(
  row: Pick<ScreenItem, 'menuCd' | 'menuNmEn' | 'menuNmVn'>,
): string | undefined {
  return menuName(row) || undefined;
}
