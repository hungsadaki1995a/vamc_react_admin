import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import AppRadio from '@/components/inputs/AppRadio';
import AppSelect from '@/components/inputs/AppSelect';
import Spinbox from '@/components/inputs/Spinbox';
import TextInput from '@/components/inputs/TextInput';
import { useNotify } from '@/hooks/use-notify';
import { FEE_ERRORS } from '@/api/system/fee-api';
import type {
  Fee,
  FeeCategory,
  FeeCurrency,
  FeeMethod,
  FeeRequest,
  YesNo,
} from '@/api/system/fee-api';
import { SysButton } from '@/components/common/sys-ui/SysListUi';
import { SysField, SysFieldGrid, SysFormModal } from '@/components/common/sys-ui/SysFormUi';
import { getUseYnRadioOptions } from '@/config/sys-constants';
import { SYS_DIALOG_LABELS, SYS_MESSAGES } from '@/config/sys-messages';
import { errorMessage } from '@/utils/system-utils';
import { useFieldErrors } from '@/hooks/use-field-errors';
import { useSysDialogs } from '@/hooks/use-sys-dialogs';
import {
  FEE_CURRENCY_OPTIONS,
  getFeeMethodOptions,
  amountFormatter,
  amountParser,
  feeCategoryLabel,
  isLegacyFee,
} from './fee-constants';
import { useChangeFeeUse, useDeleteFee, useFee, useFeeTypeOptions, useSaveFee } from './use-fees';
import styles from './fee-management.module.scss';

// Fee Management - Register / Edit popup (VPA090103P01).
// Saved in one call (Use included); items stay editable while in use.
// A legacy `MDT` item cannot be saved by PUT (FEE004): only Use can be switched, or it can be deleted.

type FieldKey =
  | 'useYn'
  | 'category'
  | 'order'
  | 'name'
  | 'method'
  | 'currency'
  | 'fee'
  | 'rate'
  | 'minAmount'
  | 'description';

interface FeeFormState {
  useYn: YesNo;
  /** FeeCategory, or `MDT` for a legacy row. */
  category: string;
  order: number | null;
  name: string;
  method: FeeMethod;
  currency: FeeCurrency;
  fee: number | null;
  rate: number | null;
  minAmount: number | null;
  description: string;
}

const NEW_FEE: FeeFormState = {
  useYn: 'Y',
  category: 'ANFE',
  order: null,
  name: '',
  method: 'FXAMT',
  currency: 'VND',
  fee: null,
  rate: null,
  minAmount: null,
  description: '',
};

function toState(fee: Fee): FeeFormState {
  return {
    useYn: fee.useYn,
    category: fee.category,
    order: fee.order ?? null,
    name: fee.name ?? '',
    method: fee.method,
    currency: fee.currency,
    fee: fee.fee ?? null,
    rate: fee.rate ?? null,
    minAmount: fee.minAmount ?? null,
    description: fee.description ?? '',
  };
}

interface FeeModalProps {
  /** null = register. */
  feeId: string | null;
  canWrite: boolean;
  onClose: () => void;
}

/** Loads the item in edit mode, then mounts the form with it. */
export default function FeeModal({ feeId, canWrite, onClose }: FeeModalProps) {
  const { t } = useTranslation();
  const { data: detail, isFetching, isError } = useFee(feeId);
  const isCreate = feeId === null;

  if (!isCreate && !detail) {
    return (
      <SysFormModal width={1200} open title={t('system.editFeeInformation')} onCancel={onClose}>
        <LoadingSpinner spinning={isFetching}>
          <div className={styles.loading}>
            {isError ? t('messages.system.fee.loadFailed') : null}
          </div>
        </LoadingSpinner>
      </SysFormModal>
    );
  }

  return <FeeForm fee={detail ?? null} canWrite={canWrite} onClose={onClose} />;
}

function FeeForm({
  fee,
  canWrite,
  onClose,
}: {
  fee: Fee | null;
  canWrite: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const isCreate = fee === null;
  const legacy = !isCreate && isLegacyFee(fee.category);
  const { toast } = useNotify();
  const { confirm } = useSysDialogs();
  const saveFee = useSaveFee();
  const changeUse = useChangeFeeUse();
  const deleteFee = useDeleteFee();
  const typeOptions = useFeeTypeOptions();
  const { errors, setError, clearError, checkRequired, applyApiError } = useFieldErrors<FieldKey>();
  const [values, setValues] = useState<FeeFormState>(() => (fee ? toState(fee) : NEW_FEE));

  const isRate = values.method === 'TRF';
  const locked = !canWrite || legacy;

  const patch = (key: FieldKey, value: Partial<FeeFormState>) => {
    setValues((prev) => ({ ...prev, ...value }));
    clearError(key);
  };

  const changeMethod = (method: FeeMethod) => {
    // Fields of the other method are cleared, as the server drops them anyway.
    setValues((prev) => ({
      ...prev,
      method,
      ...(method === 'TRF' ? { fee: null } : { rate: null, minAmount: null }),
    }));
    ['method', 'fee', 'rate', 'minAmount'].forEach((key) => clearError(key as FieldKey));
  };

  const validate = (): boolean => {
    const required: FieldKey[] = [
      'useYn',
      'category',
      'order',
      'name',
      'method',
      'currency',
      isRate ? 'rate' : 'fee',
    ];
    if (!checkRequired(values, required)) return false;
    let valid = true;
    if (isRate && !(values.rate !== null && values.rate > 0 && values.rate <= 100)) {
      setError('rate', t('messages.system.fee.rateRange'));
      valid = false;
    }
    if (!isRate && !(values.fee !== null && values.fee > 0)) {
      setError('fee', t('messages.system.fee.positive'));
      valid = false;
    }
    if (isRate && values.minAmount !== null && values.minAmount <= 0) {
      setError('minAmount', t('messages.system.fee.positive'));
      valid = false;
    }
    return valid;
  };

  const saveLegacyUse = async () => {
    if (!fee) return;
    try {
      await changeUse.mutateAsync({ feeId: fee.feeId, useYn: values.useYn });
      toast.success(SYS_MESSAGES.updated);
      onClose();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const handleSubmit = async () => {
    if (legacy) {
      await saveLegacyUse();
      return;
    }
    if (!validate()) return;
    const request: FeeRequest = {
      useYn: values.useYn,
      category: values.category as FeeCategory,
      order: values.order as number,
      name: values.name.trim(),
      description: values.description.trim() || undefined,
      method: values.method,
      currency: values.currency,
      fee: isRate ? undefined : (values.fee ?? undefined),
      rate: isRate ? (values.rate ?? undefined) : undefined,
      minAmount: isRate ? (values.minAmount ?? undefined) : undefined,
    };
    try {
      await saveFee.mutateAsync({ feeId: fee?.feeId ?? null, request });
      toast.success(isCreate ? SYS_MESSAGES.registered : SYS_MESSAGES.updated);
      onClose();
    } catch (error) {
      const message = errorMessage(error);
      const handled = applyApiError(error, {
        [FEE_ERRORS.invalid]: ['category', message],
        [FEE_ERRORS.amountRequired]: [isRate ? 'rate' : 'fee', SYS_MESSAGES.required],
      });
      if (!handled) toast.error(message);
    }
  };

  const handleDelete = () => {
    if (!fee) return;
    confirm({
      content: SYS_MESSAGES.confirmDelete(t('messages.sys.items.thisFeeItem')),
      okText: SYS_DIALOG_LABELS.delete,
      danger: true,
      onOk: async () => {
        try {
          await deleteFee.mutateAsync(fee.feeId);
          toast.success(SYS_MESSAGES.deleted);
          onClose();
        } catch (error) {
          toast.error(errorMessage(error));
        }
      },
    });
  };

  // A legacy row's type (e.g. MDT) is no longer an active code: keep it selectable so the row still shows its type.
  const categoryOptions =
    legacy && fee && !typeOptions.some((option) => option.value === values.category)
      ? [{ value: values.category, label: feeCategoryLabel(fee) }, ...typeOptions]
      : typeOptions;

  return (
    <SysFormModal
      width={1200}
      open
      title={isCreate ? t('system.registerFeeInformation') : t('system.editFeeInformation')}
      submitText={isCreate ? t('common.register') : t('common.edit')}
      onSubmit={canWrite ? handleSubmit : undefined}
      submitting={saveFee.isPending || changeUse.isPending}
      onCancel={onClose}
      extraActions={
        legacy && canWrite ? (
          <SysButton look="danger" loading={deleteFee.isPending} onClick={handleDelete}>
            {t('common.delete')}
          </SysButton>
        ) : undefined
      }
      notice={legacy ? t('messages.system.fee.legacyNotice') : undefined}
    >
      {/* Frame layout: Fee Code | Type | Order / Use | Method | Currency / Fee Amount | Minimum Amount | Item Name / Item Content */}
      <SysFieldGrid columns={3}>
        <SysField label={t('system.feeCode')}>
          <TextInput value={fee?.feeId ?? ''} placeholder={t('system.autoGenerated')} disabled />
        </SysField>
        <SysField label={t('system.type')} required error={errors.category}>
          <AppSelect
            className={styles.fullWidth}
            value={values.category}
            options={categoryOptions}
            disabled={locked}
            onChange={(category) => patch('category', { category: String(category ?? '') })}
          />
        </SysField>
        <SysField label={t('common.order')} required error={errors.order}>
          <Spinbox
            className={styles.fullWidth}
            value={values.order}
            min={1}
            max={99}
            precision={0}
            disabled={locked}
            onChange={(order) => patch('order', { order })}
          />
        </SysField>
        <SysField label={t('system.use')} required error={errors.useYn}>
          <AppRadio.Group
            value={values.useYn}
            options={getUseYnRadioOptions()}
            disabled={!canWrite}
            onChange={(e) => patch('useYn', { useYn: e.target.value as YesNo })}
          />
        </SysField>
        <SysField label={t('system.method')} required error={errors.method ?? errors.rate}>
          <AppSelect<FeeMethod>
            className={styles.methodSelect}
            value={values.method}
            options={getFeeMethodOptions()}
            disabled={locked}
            onChange={changeMethod}
          />
          {/* Rate % input, enabled for the Rate method (spec: "Rate : % input"). */}
          <Spinbox
            className={styles.rateInput}
            value={values.rate}
            min={0}
            max={100}
            precision={2}
            suffix="%"
            disabled={locked || !isRate}
            onChange={(rate) => patch('rate', { rate })}
          />
        </SysField>
        <SysField label={t('system.currency')} required error={errors.currency}>
          <AppSelect<FeeCurrency>
            className={styles.fullWidth}
            value={values.currency}
            options={FEE_CURRENCY_OPTIONS}
            disabled={locked}
            onChange={(currency) => patch('currency', { currency })}
          />
        </SysField>
        <SysField label={t('system.feeAmount')} required={!isRate} error={errors.fee}>
          <Spinbox
            className={`${styles.fullWidth} ${styles.amountInput}`}
            value={values.fee}
            min={0}
            placeholder="0"
            formatter={amountFormatter}
            parser={amountParser}
            disabled={locked || isRate}
            onChange={(amount) => patch('fee', { fee: amount })}
          />
        </SysField>
        <SysField label={t('system.minimumAmount')} error={errors.minAmount}>
          <Spinbox
            className={`${styles.fullWidth} ${styles.amountInput}`}
            value={values.minAmount}
            min={0}
            formatter={amountFormatter}
            parser={amountParser}
            disabled={locked || !isRate}
            onChange={(minAmount) => patch('minAmount', { minAmount })}
          />
        </SysField>
        <SysField label={t('system.itemName')} required error={errors.name}>
          <TextInput
            value={values.name}
            maxLength={300}
            disabled={locked}
            onChange={(e) => patch('name', { name: e.target.value })}
          />
        </SysField>
        <SysField label={t('system.itemContent')} span="full" error={errors.description}>
          <TextInput
            value={values.description}
            maxLength={1000}
            disabled={locked}
            onChange={(e) => patch('description', { description: e.target.value })}
          />
        </SysField>
      </SysFieldGrid>
    </SysFormModal>
  );
}
