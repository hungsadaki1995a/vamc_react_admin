import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import AuthHeader from '@/components/auth/AuthHeader';
import ContentTabs from '@/components/common/content-tabs/ContentTabs';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import Popup from '@/components/common/popup/Popup';
import type { ContentTabItem } from '@/types/content-tabs';
import type { ZaloVerificationResult } from '@/types/auth';
import { PUBLIC_ROUTES } from '@/app/route-constants';
import vamcLogoLogin from '@/assets/vamc-logo-login.png';
import EmailVerificationForm from './components/EmailVerificationForm';
import PasswordResetForm from './components/PasswordResetForm';
import ZaloVerificationForm from './components/ZaloVerificationForm';
import { useVerifyResetTokenQuery } from './hooks/use-find-password';
import styles from '../find-id-page/index.module.scss';

type VerificationTab = 'email' | 'zalo';

/** Find Password page with Email/Zalo verification and Password Reset step. */
export default function FindPasswordPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlToken = searchParams.get('token')?.trim() || null;

  const [activeTab, setActiveTab] = useState<VerificationTab>('email');
  const [zaloVerified, setZaloVerified] = useState<ZaloVerificationResult | null>(null);
  const [expiredError, setExpiredError] = useState(false);
  const [formResetKey, setFormResetKey] = useState(0);

  const verifyQuery = useVerifyResetTokenQuery(urlToken);

  const tabItems: ContentTabItem<VerificationTab>[] = [
    { key: 'email', label: t('auth.findPassword.emailTab') },
    { key: 'zalo', label: t('auth.findPassword.zaloTab') },
  ];

  const isUrlTokenVerified =
    Boolean(urlToken) && verifyQuery.isSuccess && Boolean(verifyQuery.data?.loginId);
  const activeToken = isUrlTokenVerified ? urlToken : (zaloVerified?.token ?? null);
  const maskedLoginId = isUrlTokenVerified
    ? (verifyQuery.data?.loginId ?? '')
    : (zaloVerified?.maskedLoginId ?? '');
  const isResetView = Boolean(activeToken);
  const isInvalidLinkOpen = expiredError || (Boolean(urlToken) && verifyQuery.isError);

  const handleCloseInvalidLink = () => {
    setExpiredError(false);
    sessionStorage.removeItem('findPassword_email');
    if (urlToken) {
      setSearchParams({}, { replace: true });
    }
    setFormResetKey((prev) => prev + 1);
  };

  const handleTokenExpired = () => {
    setExpiredError(true);
    setZaloVerified(null);
    if (urlToken) {
      setSearchParams({}, { replace: true });
    }
  };

  return (
    <div className={styles.container}>
      <AuthHeader />

      <main className={styles.content}>
        <div className={styles.card}>
          <div className={styles.header}>
            <img src={vamcLogoLogin} alt="VAMC" className={styles.logo} />
            <h1 className={styles.title}>
              {isResetView ? t('auth.findPassword.resetTitle') : t('auth.findPassword.title')}
            </h1>
            {isResetView && (
              <p className={styles.subtitle}>{t('auth.findPassword.resetSubtitle')}</p>
            )}
          </div>

          {urlToken && verifyQuery.isLoading ? (
            <div className={styles.confirmResult}>
              <LoadingSpinner />
            </div>
          ) : isResetView && activeToken ? (
            <PasswordResetForm
              token={activeToken}
              maskedLoginId={maskedLoginId}
              onTokenExpired={handleTokenExpired}
            />
          ) : (
            <>
              <ContentTabs
                items={tabItems}
                activeKey={activeTab}
                onChange={(key) => {
                  setExpiredError(false);
                  if (urlToken) {
                    setSearchParams({}, { replace: true });
                  }
                  setActiveTab(key);
                }}
                ariaLabel={t('auth.findPassword.title')}
                fullWidth
              />

              {activeTab === 'email' ? (
                <EmailVerificationForm key={formResetKey} />
              ) : (
                <ZaloVerificationForm onConfirmSuccess={setZaloVerified} />
              )}

              <div className={styles.links}>
                <button
                  type="button"
                  className={styles.linkBtn}
                  onClick={() => navigate(PUBLIC_ROUTES.LOGIN)}
                >
                  {t('auth.findPassword.backToLogin')}
                </button>
              </div>
            </>
          )}
        </div>
      </main>

      <Popup
        open={isInvalidLinkOpen}
        title={t('auth.findPassword.invalidLinkTitle')}
        status="info"
        hideCancel
        confirmText={t('auth.findPassword.invalidLinkOk')}
        onConfirm={handleCloseInvalidLink}
        onCancel={handleCloseInvalidLink}
      >
        {t('auth.findPassword.invalidLinkMessage')}
      </Popup>
    </div>
  );
}
