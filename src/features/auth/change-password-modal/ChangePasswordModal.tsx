import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Form } from 'antd';
import Popup from '@/components/common/popup/Popup';
import TextInput from '@/components/inputs/TextInput';
import { useNotify } from '@/hooks/use-notify';
import { ApiError } from '@/lib/api/error';
import { useChangePassword } from './use-change-password';

// Change Password popup (VPA01000001) — PUT /api/auth/password (RSA-OAEP encrypted).

const PASSWORD_POLICY_REGEX = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z\d\s]).{8,72}$/;

interface FormValues {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface ChangePasswordModalProps {
  open: boolean;
  /** True when forced right after login (`requirePasswordChange === true`). */
  forced?: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function ChangePasswordModal({
  open,
  forced = false,
  onClose,
  onSuccess,
}: ChangePasswordModalProps) {
  const { t } = useTranslation();
  const { toast } = useNotify();
  const [form] = Form.useForm<FormValues>();
  const [serverError, setServerError] = useState<string | null>(null);
  const mutation = useChangePassword();

  const currentPassword = Form.useWatch('currentPassword', form) ?? '';
  const newPassword = Form.useWatch('newPassword', form) ?? '';
  const confirmPassword = Form.useWatch('confirmPassword', form) ?? '';
  const isSubmitDisabled = !currentPassword || !newPassword || !confirmPassword;

  const handleClose = () => {
    if (forced) return;
    form.resetFields();
    setServerError(null);
    onClose();
  };

  const handleConfirm = async () => {
    setServerError(null);
    let values: FormValues;
    try {
      values = await form.validateFields();
    } catch {
      return;
    }

    try {
      await mutation.mutateAsync({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      form.resetFields();
      toast.success(t('auth.findPassword.resetSuccessMsg', 'Password has been changed.'));
      onSuccess();
    } catch (err) {
      const apiErr = ApiError.from(err);
      if (apiErr.errorCode === 'EMP005') {
        form.setFields([{ name: 'currentPassword', errors: [apiErr.userMessage] }]);
      } else if (apiErr.errorCode === 'EMP006' || apiErr.errorCode === 'EMP007') {
        form.setFields([{ name: 'newPassword', errors: [apiErr.userMessage] }]);
      } else {
        setServerError(apiErr.userMessage);
      }
    }
  };

  return (
    <Popup
      open={open}
      width={440}
      title={t('auth.findPassword.changePassword', 'Change Password')}
      onConfirm={() => {
        void handleConfirm();
      }}
      onCancel={handleClose}
      confirmText={t('common.change', 'Change')}
      cancelText={t('messages.dialog.cancel', 'Cancel')}
      confirmLoading={mutation.isPending}
      confirmDisabled={isSubmitDisabled}
      hideCancel={forced}
      closable={!forced}
      mask={{ closable: !forced }}
    >
      {forced && (
        <p className="typo-b2-regular text-text-secondary mb-4">
          {t('auth.initialPassword.subtitle')}
        </p>
      )}
      {serverError && (
        <p className="typo-b2-regular text-status-error mb-3" role="alert">
          {serverError}
        </p>
      )}
      <Form form={form} layout="vertical" autoComplete="off">
        <Form.Item
          label="Current Password"
          name="currentPassword"
          rules={[{ required: true, message: 'Please enter your current password.' }]}
        >
          <TextInput
            variant="password"
            placeholder="Enter current password"
            autoComplete="current-password"
            onChange={() => {
              if (serverError) setServerError(null);
            }}
          />
        </Form.Item>

        <Form.Item
          label="New Password"
          name="newPassword"
          dependencies={['currentPassword']}
          rules={[
            { required: true, message: t('auth.initialPassword.newPasswordRequired') },
            {
              pattern: PASSWORD_POLICY_REGEX,
              message: t('auth.initialPassword.newPasswordRule'),
            },
            ({ getFieldValue }) => ({
              validator(_, value: string) {
                if (!value || getFieldValue('currentPassword') !== value) {
                  return Promise.resolve();
                }
                return Promise.reject(
                  new Error('New password must be different from the current password.'),
                );
              },
            }),
          ]}
        >
          <TextInput
            variant="password"
            placeholder="Enter new password"
            autoComplete="new-password"
          />
        </Form.Item>

        <Form.Item
          label="Confirm New Password"
          name="confirmPassword"
          dependencies={['newPassword']}
          rules={[
            { required: true, message: t('auth.initialPassword.confirmPasswordRequired') },
            ({ getFieldValue }) => ({
              validator(_, value: string) {
                if (!value || getFieldValue('newPassword') === value) {
                  return Promise.resolve();
                }
                return Promise.reject(new Error(t('auth.initialPassword.passwordMismatch')));
              },
            }),
          ]}
        >
          <TextInput
            variant="password"
            placeholder="Re-enter new password"
            autoComplete="new-password"
          />
        </Form.Item>
      </Form>
    </Popup>
  );
}
