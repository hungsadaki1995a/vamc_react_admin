import type { MenuSeCd, MenuSetting, YesNo } from '@/api/system/menu-setting-api';

// Form model and helpers of the Menu Settings detail panel.

export interface MenuForm {
  menuCd: string;
  useYn: YesNo;
  menuNmVn: string;
  menuNmEn: string;
  lblCd: string;
}

export type MenuFormKey = keyof MenuForm;

export const REQUIRED_MENU_FIELDS: MenuFormKey[] = [
  'menuCd',
  'useYn',
  'menuNmVn',
  'menuNmEn',
  'lblCd',
];

export const menuCodePattern = (menuSeCd: MenuSeCd) => new RegExp(`^${menuSeCd}\\d{8}$`);

export function toMenuForm(menu: MenuSetting): MenuForm {
  return {
    menuCd: menu.menuCd,
    useYn: menu.useYn,
    menuNmVn: menu.menuNmVn ?? '',
    menuNmEn: menu.menuNmEn ?? '',
    lblCd: menu.lblCd ?? '',
  };
}

/** New menu: Menu Code and Label Key start empty, the user enters them. */
export function emptyMenuForm(): MenuForm {
  return {
    menuCd: '',
    useYn: 'Y',
    menuNmVn: '',
    menuNmEn: '',
    lblCd: '',
  };
}

export const sameMenuForm = (a: MenuForm, b: MenuForm) =>
  (Object.keys(a) as MenuFormKey[]).every((key) => a[key] === b[key]);
