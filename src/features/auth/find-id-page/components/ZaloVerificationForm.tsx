import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useForm, useWatch, Controller } from 'react-hook-form';
import { Form, App } from 'antd';
import { DownOutlined } from '@ant-design/icons';
import ActionButton from '@/components/common/actions/ActionButton';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import { useLocaleStore } from '@/stores/locale-store';
import { ApiError } from '@/lib/api/error';
import { useConfirmFindIdMutation, useFindIdMutation } from '../hooks/use-find-id';
import type { FindIdZaloVerificationFormProps } from '@/types/auth';
import styles from '../index.module.scss';

type ZaloFormValues = {
  name: string;
  countryCode: string;
  phoneNumber: string;
  code: string;
};

const CODE_TTL_SECONDS = 180;

const COUNTRY_CODE_OPTIONS = [
  { value: '+84', label: '+84' },
  { value: '+82', label: '+82' },
];

/** Validates mobile number digits according to selected country code (+84 VN, +82 KR, or generic 8-15 digits). */
function isValidPhoneForCountry(countryCode: string, rawPhone: string): boolean {
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return false;
  if (countryCode === '+84') {
    return /^0?[35789]\d{8}$/.test(digits);
  }
  if (countryCode === '+82') {
    return /^0?1[016789]\d{7,8}$/.test(digits);
  }
  return /^\d{8,15}$/.test(digits);
}

function toE164Phone(countryCode: string, rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '').replace(/^0/, '');
  return `${countryCode}${digits}`;
}

function resolveTtlSeconds(expiresAt?: string): number {
  if (!expiresAt) return CODE_TTL_SECONDS;
  const diffSec = Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000);
  return Number.isFinite(diffSec) && diffSec > 0 ? diffSec : CODE_TTL_SECONDS;
}

function formatCountdown(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/** Zalo phone verification form for finding a user's login ID. */
export default function ZaloVerificationForm({
  onConfirmSuccess,
}: FindIdZaloVerificationFormProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const locale = useLocaleStore((s) => s.locale);
  const { mutateAsync: requestFindId, isPending: isSendPending } = useFindIdMutation();
  const { mutateAsync: confirmFindId, isPending: isVerifyPending } = useConfirmFindIdMutation();

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [codeErrorMsg, setCodeErrorMsg] = useState<string | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [codeSent, setCodeSent] = useState(false);
  const [codeVerified, setCodeVerified] = useState(false);
  const [confirmedLoginId, setConfirmedLoginId] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(CODE_TTL_SECONDS);

  const form = useForm<ZaloFormValues>({
    mode: 'onTouched',
    defaultValues: { name: '', countryCode: '+84', phoneNumber: '', code: '' },
  });

  const [name, phoneNumber, codeValue] = useWatch({
    control: form.control,
    name: ['name', 'phoneNumber', 'code'],
  });
  const isSendDisabled = !name?.trim() || !phoneNumber?.trim();
  const isVerifyDisabled = !codeValue?.trim() || codeVerified;

  useEffect(() => {
    if (!codeSent || codeVerified || secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [codeSent, codeVerified, secondsLeft]);

  const handleSendCode = async () => {
    const valid = await form.trigger(['name', 'phoneNumber']);
    if (!valid) return;

    const { name: fullName, countryCode, phoneNumber: rawPhone } = form.getValues();
    setErrorMsg(null);
    setCodeErrorMsg(null);
    try {
      const result = await requestFindId({
        channel: 'ZALO',
        fullName: fullName.trim(),
        phone: toE164Phone(countryCode, rawPhone),
        urlCallback: `${window.location.origin}${window.location.pathname}`,
      });
      setRequestId(result?.requestId ?? null);
      setCodeSent(true);
      setCodeVerified(false);
      setConfirmedLoginId(null);
      setSecondsLeft(resolveTtlSeconds(result?.expiresAt));
      message.success(t('auth.findId.codeSentMsg'));
    } catch (err) {
      const apiErr = ApiError.from(err);
      setErrorMsg(apiErr.statusCode === 404 ? t('auth.findId.noAccountMatch') : apiErr.userMessage);
    }
  };

  const handleVerifyCode = async () => {
    const valid = await form.trigger('code');
    if (!valid || !requestId) return;
    if (secondsLeft <= 0) {
      setCodeErrorMsg(t('auth.findId.codeExpired'));
      return;
    }

    setCodeErrorMsg(null);
    try {
      const result = await confirmFindId({
        channel: 'ZALO',
        requestId,
        code: form.getValues('code').trim(),
      });
      setConfirmedLoginId(result?.loginId ?? '');
      setCodeVerified(true);
      message.success(t('auth.findId.codeVerifiedMsg'));
    } catch (err) {
      const apiErr = ApiError.from(err);
      setCodeVerified(false);
      setConfirmedLoginId(null);
      if (apiErr.errorCode === 'RCV006') {
        setCodeErrorMsg(t('auth.findId.codeMismatch'));
      } else if (apiErr.errorCode === 'RCV007') {
        setCodeErrorMsg(t('auth.findId.codeExpired'));
      } else {
        setCodeErrorMsg(apiErr.userMessage);
      }
    }
  };

  const handleConfirm = () => {
    if (!codeVerified || confirmedLoginId === null) {
      message.warning(t('auth.findId.verifyFirstMsg'));
      return;
    }
    onConfirmSuccess(confirmedLoginId);
  };

  return (
    <Form
      key={`zalo-${locale}`}
      onFinish={form.handleSubmit(handleConfirm)}
      autoComplete="off"
      layout="vertical"
      className={styles.form}
    >
      <div className={styles.fields}>
        <div className={styles.field}>
          <label htmlFor="findId_zalo_name" className={styles.label}>
            {t('auth.findId.nameLabel')}
          </label>
          <Controller
            name="name"
            control={form.control}
            rules={{ required: t('auth.findId.nameRequired') }}
            render={({ field, fieldState }) => (
              <Form.Item
                validateStatus={fieldState.error ? 'error' : ''}
                help={fieldState.error?.message}
              >
                <TextInput
                  {...field}
                  id="findId_zalo_name"
                  readOnly={codeVerified}
                  placeholder={t('auth.findId.namePlaceholder')}
                  className={codeVerified ? styles.readonlyInput : styles.input}
                  onChange={(e) => {
                    if (errorMsg) setErrorMsg(null);
                    field.onChange(e);
                  }}
                />
              </Form.Item>
            )}
          />
        </div>

        <div className={styles.verifySection}>
          <div className={styles.field}>
            <label htmlFor="findId_phone" className={styles.label}>
              {t('auth.findId.phoneLabel')}
            </label>
            <div className={styles.phoneRow}>
              <Controller
                name="countryCode"
                control={form.control}
                render={({ field }) => (
                  <AppSelect
                    {...field}
                    disabled={codeVerified}
                    options={COUNTRY_CODE_OPTIONS}
                    className={styles.countrySelect}
                    suffixIcon={<DownOutlined className="text-[11px] text-gray-800!" />}
                    onChange={(val) => {
                      field.onChange(val);
                      if (form.getValues('phoneNumber')) {
                        void form.trigger('phoneNumber');
                      }
                    }}
                  />
                )}
              />
              <div className={styles.phoneInputWrap}>
                <Controller
                  name="phoneNumber"
                  control={form.control}
                  rules={{
                    required: t('auth.findId.phoneRequired'),
                    validate: (v) =>
                      isValidPhoneForCountry(form.getValues('countryCode'), v) ||
                      t('auth.findId.phoneInvalid'),
                  }}
                  render={({ field, fieldState }) => (
                    <Form.Item
                      validateStatus={fieldState.error || errorMsg ? 'error' : ''}
                      help={fieldState.error?.message || errorMsg}
                    >
                      <TextInput
                        {...field}
                        id="findId_phone"
                        type="tel"
                        inputMode="numeric"
                        maxLength={15}
                        readOnly={codeVerified}
                        placeholder={t('auth.findId.phonePlaceholder')}
                        className={codeVerified ? styles.readonlyInput : styles.input}
                        onChange={(e) => {
                          if (errorMsg) setErrorMsg(null);
                          field.onChange(e.target.value.replace(/\D/g, ''));
                        }}
                      />
                    </Form.Item>
                  )}
                />
              </div>
            </div>
          </div>

          {codeSent && (
            <>
              <ActionButton
                intent="quaternary"
                appearance="outlined"
                block
                disabled
                className={styles.sentDisabledBtn}
              >
                {t('auth.findId.sendCode')}
              </ActionButton>

              <div className={styles.codeRow}>
                <div className={styles.codeInputWrap}>
                  <Controller
                    name="code"
                    control={form.control}
                    rules={{ required: t('auth.findId.codeRequired') }}
                    render={({ field, fieldState }) => (
                      <Form.Item
                        validateStatus={fieldState.error || codeErrorMsg ? 'error' : ''}
                        help={fieldState.error?.message || codeErrorMsg}
                      >
                        <TextInput
                          {...field}
                          id="findId_code"
                          readOnly={codeVerified}
                          placeholder={t('auth.findId.codePlaceholder')}
                          className={codeVerified ? styles.readonlyInput : styles.codeInput}
                          onChange={(e) => {
                            if (codeErrorMsg) setCodeErrorMsg(null);
                            if (codeVerified) {
                              setCodeVerified(false);
                              setConfirmedLoginId(null);
                            }
                            field.onChange(e);
                          }}
                        />
                      </Form.Item>
                    )}
                  />
                  {!codeVerified &&
                    (secondsLeft > 0 ? (
                      <span className={styles.timer}>{formatCountdown(secondsLeft)}</span>
                    ) : (
                      <button
                        type="button"
                        className={styles.resendBtn}
                        disabled={isSendPending}
                        onClick={handleSendCode}
                      >
                        {t('auth.findId.resend')}
                      </button>
                    ))}
                </div>

                <ActionButton
                  intent="quaternary"
                  appearance="outlined"
                  loading={isVerifyPending}
                  disabled={isVerifyDisabled}
                  onClick={handleVerifyCode}
                  className={styles.verifyBtn}
                >
                  {t('auth.findId.verify')}
                </ActionButton>
              </div>

              {codeVerified && (
                <p className={styles.verifiedMessage}>{t('auth.findId.verificationComplete')}</p>
              )}
            </>
          )}
        </div>
      </div>

      {!codeSent ? (
        <ActionButton
          intent="primary"
          appearance="filled"
          block
          loading={isSendPending}
          disabled={isSendDisabled}
          onClick={handleSendCode}
          className={styles.primaryBtn}
        >
          {t('auth.findId.sendCode')}
        </ActionButton>
      ) : (
        <ActionButton
          intent="primary"
          appearance="filled"
          htmlType="submit"
          block
          disabled={!codeVerified}
          className={styles.primaryBtn}
        >
          {t('auth.findId.confirm')}
        </ActionButton>
      )}
    </Form>
  );
}
