import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import AppRadio from '@/components/inputs/AppRadio';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import { useNotify } from '@/hooks/use-notify';
import { FORM_ERRORS } from '@/api/system/form-api';
import type { FormItem, FormLang, FormSaveRequest, YesNo } from '@/api/system/form-api';
import { SysField, SysFieldGrid, SysFormModal } from '@/components/common/sys-ui/SysFormUi';
import { getUseYnRadioOptions } from '@/config/sys-constants';
import { SYS_MESSAGES } from '@/config/sys-messages';
import { errorMessage } from '@/utils/system-utils';
import { useFieldErrors } from '@/hooks/use-field-errors';
import { useSaveForm } from './use-forms';

// Form Management - Register / Edit popup (VPA090102P01).

type FieldKey = 'formNo' | 'langCd' | 'useYn' | 'formNm' | 'fileUrl';

interface FormState {
  formNo: string;
  langCd: FormLang | undefined;
  useYn: YesNo;
  formNm: string;
  fileUrl: string;
}

const LANG_OPTIONS: { value: FormLang; label: string }[] = [
  { value: 'VN', label: 'VN' },
  { value: 'EN', label: 'EN' },
];

const FORM_NO_PATTERN = /^\d{4}$/;
const FILE_URL_PATTERN = /^https:\/\/\S+\.(docx|xlsx|pdf)$/i;

interface FormModalProps {
  /** null = register. */
  form: FormItem | null;
  canWrite: boolean;
  onClose: () => void;
}

export default function FormModal({ form, canWrite, onClose }: FormModalProps) {
  const { t } = useTranslation();
  const isCreate = form === null;
  const { toast } = useNotify();
  const saveForm = useSaveForm();
  const { errors, setError, clearError, checkRequired, applyApiError } = useFieldErrors<FieldKey>();

  const [values, setValues] = useState<FormState>(() => ({
    formNo: form?.formNo ?? '',
    langCd: form?.langCd,
    useYn: form?.useYn ?? 'Y',
    formNm: form?.formNm ?? '',
    fileUrl: form?.fileUrl ?? '',
  }));

  const patch = (key: FieldKey, value: Partial<FormState>) => {
    setValues((prev) => ({ ...prev, ...value }));
    clearError(key);
  };

  const validate = (): boolean => {
    if (!checkRequired(values, ['formNo', 'langCd', 'useYn', 'formNm', 'fileUrl'])) return false;
    let valid = true;
    if (!FORM_NO_PATTERN.test(values.formNo.trim())) {
      setError('formNo', t('messages.system.form.formNoDigits'));
      valid = false;
    }
    if (!FILE_URL_PATTERN.test(values.fileUrl.trim())) {
      setError('fileUrl', t('messages.system.form.invalidUrl'));
      valid = false;
    }
    return valid;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    const request: FormSaveRequest = {
      formNo: values.formNo.trim(),
      langCd: values.langCd as FormLang,
      useYn: values.useYn,
      formNm: values.formNm.trim(),
      fileUrl: values.fileUrl.trim(),
    };
    try {
      await saveForm.mutateAsync({ isCreate, request });
      toast.success(isCreate ? SYS_MESSAGES.registered : SYS_MESSAGES.updated);
      onClose();
    } catch (error) {
      const handled = applyApiError(error, {
        [FORM_ERRORS.duplicate]: ['formNo', SYS_MESSAGES.duplicate(t('messages.sys.items.formNo'))],
        [FORM_ERRORS.invalidUrl]: ['fileUrl', t('messages.system.form.invalidUrl')],
      });
      if (!handled) toast.error(errorMessage(error));
    }
  };

  const title = isCreate ? t('system.registerForm') : t('system.editForm');

  return (
    <SysFormModal
      width={1200}
      open
      title={title}
      submitText={isCreate ? t('common.register') : t('common.edit')}
      onSubmit={canWrite ? handleSubmit : undefined}
      submitting={saveForm.isPending}
      onCancel={onClose}
    >
      <SysFieldGrid columns={3}>
        <SysField label={t('system.formNo')} required error={errors.formNo}>
          <TextInput
            value={values.formNo}
            placeholder={t('common.exampleValue', { value: '1000' })}
            maxLength={4}
            inputMode="numeric"
            disabled={!isCreate}
            onChange={(e) => patch('formNo', { formNo: e.target.value.replace(/\D/g, '') })}
          />
        </SysField>
        <SysField label={t('system.language')} required error={errors.langCd}>
          <AppSelect<FormLang>
            value={values.langCd}
            placeholder={t('system.select')}
            options={LANG_OPTIONS}
            onChange={(langCd) => patch('langCd', { langCd })}
          />
        </SysField>
        <SysField label={t('system.use')} required error={errors.useYn}>
          <AppRadio.Group
            value={values.useYn}
            options={getUseYnRadioOptions()}
            onChange={(e) => patch('useYn', { useYn: e.target.value as YesNo })}
          />
        </SysField>
        <SysField label={t('system.formName')} required span="full" error={errors.formNm}>
          <TextInput
            value={values.formNm}
            maxLength={100}
            onChange={(e) => patch('formNm', { formNm: e.target.value })}
          />
        </SysField>
        <SysField label={t('system.fileUrl')} required span="full" error={errors.fileUrl}>
          <TextInput
            value={values.fileUrl}
            placeholder={t('common.exampleValue', {
              value: 'https://cdn.vamc.vn/form/1000_en.docx',
            })}
            maxLength={2000}
            onChange={(e) => patch('fileUrl', { fileUrl: e.target.value })}
          />
        </SysField>
      </SysFieldGrid>
    </SysFormModal>
  );
}
