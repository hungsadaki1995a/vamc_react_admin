import { useEffect } from 'react';
import { App as AntApp, ConfigProvider } from 'antd';
import { useTranslation } from 'react-i18next';
import { APP_THEME } from '@/config/theme-config';
import { apiNotify } from '@/lib/api/api-notify';
import { useRestoreSession } from '@/hooks/use-restore-session';
import { useAppSync } from '@/hooks/use-app-sync';
import AppDialogHost from '@/components/common/popup/AppDialogHost';
import GlobalLoadingSpinner from '@/components/common/feedback/GlobalLoadingSpinner';
import { createToast, TOAST_DURATION } from '@/components/common/feedback/toast';
import { DEFAULT_SPIN_INDICATOR } from '@/components/common/loading/LoadingSpinner';
import AppRoutes from './AppRoutes';

// Registers axios interceptor error messages into the antd message context.
// Must be rendered inside <AntApp> to access App.useApp().
function ApiNotifyBridge() {
  const { message } = AntApp.useApp();
  useEffect(() => {
    const toast = createToast(message);
    apiNotify.setHandler((level, content) => toast[level](content));
  }, [message]);
  return null;
}

export default function App() {
  useRestoreSession();
  const { antLocale } = useAppSync();
  const { t } = useTranslation();

  return (
    <ConfigProvider
      locale={antLocale}
      theme={APP_THEME}
      modal={{
        centered: true,
        mask: { blur: false },
        closable: { 'aria-label': t('common.close') },
      }}
      spin={{ indicator: DEFAULT_SPIN_INDICATOR }}
      // antd removes the click ripple through a node that may be gone already (`__rc_react_root__` error).
      wave={{ disabled: true }}
      // Tables without their own `locale.emptyText` show the plain design message (icon + layout come from global.scss).
      renderEmpty={(componentName) =>
        componentName === 'Table' ? t('common.noResults') : undefined
      }
    >
      {/* Toast: one at a time — a new toast replaces the current one */}
      <AntApp message={{ maxCount: 1, duration: TOAST_DURATION }}>
        <GlobalLoadingSpinner />
        <AppDialogHost />
        <ApiNotifyBridge />
        <AppRoutes />
      </AntApp>
    </ConfigProvider>
  );
}
