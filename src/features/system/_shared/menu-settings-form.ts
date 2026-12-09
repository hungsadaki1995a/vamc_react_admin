import type { MenuSeCd, MenuSetting, YesNo } from '@/api/system/menu-setting-api';

// Form model and helpers of the Menu Settings detail panel.

export interface MenuForm {
  menuCd: string;
  useYn: YesNo;
  menuNmVn: string;
  menuNmEn: string;
  lblCd: string;
  /** Web Path (W) / Screen ID (A). */
  menuUrlAddr: string;
  /** Admin "Show in Menu" (MENU_EXPSR_YN): N hides it from the LNB, access and permissions stay. */
  showInMenu: YesNo;
}

export type MenuFormKey = keyof MenuForm;

export const REQUIRED_MENU_FIELDS: MenuFormKey[] = ['menuCd', 'useYn', 'menuNmVn', 'menuNmEn', 'lblCd'];

export const menuCodePattern = (menuSeCd: MenuSeCd) => new RegExp(`^${menuSeCd}\\d{8}$`);

export function toMenuForm(menu: MenuSetting): MenuForm {
  return {
    menuCd: menu.menuCd,
    useYn: menu.useYn,
    menuNmVn: menu.menuNmVn ?? '',
    menuNmEn: menu.menuNmEn ?? '',
    lblCd: menu.lblCd ?? '',
    menuUrlAddr: menu.menuUrlAddr ?? '',
    showInMenu: menu.menuExpsrYn ?? 'Y',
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
    menuUrlAddr: '',
    showInMenu: 'Y',
  };
}

export const sameMenuForm = (a: MenuForm, b: MenuForm) =>
  (Object.keys(a) as MenuFormKey[]).every((key) => a[key] === b[key]);

