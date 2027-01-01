import { useEffect, useRef } from 'react';
import enUS from 'antd/locale/en_US';
import viVN from 'antd/locale/vi_VN';
import dayjs from 'dayjs';
import 'dayjs/locale/vi';
import 'dayjs/locale/en';
import { useLocaleStore } from '@/stores/locale-store';
import { useAuthStore } from '@/stores/auth-store';
import { useComcdStore } from '@/stores/common-code-store';
import { useLabelStore } from '@/stores/label-store';
import { useMenuStore } from '@/stores/menu-store';
import { queryClient } from '@/lib/api/query-client';
import { toIsoLangTag } from '@/utils/locale-storage';
import i18n from '@/lib/i18n';

/** Syncs Dayjs/HTML locale and locale-dependent stores (common codes, menus). */
export function useAppSync() {
  const locale = useLocaleStore((s) => s.locale);
  const antLocale = locale === 'vn' ? viVN : enUS;
  const loadedLocale = useRef(locale);

  useEffect(() => {
    const isoTag = toIsoLangTag(locale);
    dayjs.locale(isoTag);
    document.documentElement.setAttribute('lang', isoTag);
    if (i18n.language !== locale) {
      i18n.changeLanguage(locale);
    }
  }, [locale]);

  useEffect(() => {
    useComcdStore.getState().loadCodes();
    // Only menus require authentication — calling without a token triggers a 401 and an
    // unnecessary silent refresh (/api/auth/refresh) that also fails with 401 on the login page.
    // Safe to guard here because loadMenuForProject is already called on login and restoreSession.
    if (useAuthStore.getState().accessToken) {
      void useMenuStore.getState().loadMenuForProject();
      void useLabelStore.getState().loadLabels();
      // The server names codes, menus and statuses in the request language: what is on screen is read
      // again. Skipped: queries with the language in their key, and grids holding unsaved edits.
      if (loadedLocale.current !== locale) {
        void queryClient.invalidateQueries({
          predicate: ({ queryKey, meta }) =>
            !queryKey.includes(locale) && meta?.keepOnLocaleChange !== true,
        });
      }
    }
    loadedLocale.current = locale;
  }, [locale]);

  return { antLocale };
}
