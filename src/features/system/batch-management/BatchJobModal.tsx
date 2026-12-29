import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import AppRadio from '@/components/inputs/AppRadio';
import TextInput from '@/components/inputs/TextInput';
import { useNotify } from '@/hooks/use-notify';
import type { BatchJobItem, BatchJobSaveRequest } from '@/api/system/batch-api';
import { getUseYnRadioOptions } from '@/config/sys-constants';
import type { YesNo } from '@/config/sys-constants';
import { SYS_MESSAGES } from '@/config/sys-messages';
import { SysButton } from '@/components/common/sys-ui/SysListUi';
import { SysField, SysFieldGrid, SysFormModal } from '@/components/common/sys-ui/SysFormUi';
import { errorMessage } from '@/utils/system-utils';
import { useFieldErrors } from '@/hooks/use-field-errors';
import { CRON_MAX_LENGTH, isValidCron, toCronInput } from './batch-utils';
import { useCreateBatchJob, useUpdateBatchJob } from './use-batch-jobs';

type FieldKey = 'btchJobNm' | 'clsNm' | 'cronExpression';

interface FormValues {
  btchJobNm: string;
  clsNm: string;
  useYn: YesNo;
  cronExpression: string;
  jobExpln: string;
}

interface BatchJobModalProps {
  /** Edit mode when given, register mode otherwise. */
  job?: BatchJobItem;
  canWrite: boolean;
  onClose: () => void;
  onOpenHistory: (jobName: string) => void;
}

function toFormValues(job?: BatchJobItem): FormValues {
  return {
    btchJobNm: job?.btchJobNm ?? '',
    clsNm: job?.clsNm ?? '',
    useYn: job && !job.scheduleVtlzYn ? 'N' : 'Y',
    cronExpression: job?.cronExpression ?? '',
    jobExpln: job?.jobExpln ?? '',
  };
}

/** Batch Management - Register/Edit (VPA090404P01). Mount with a `key` so the form starts from `job`. */
export default function BatchJobModal({
  job,
  canWrite,
  onClose,
  onOpenHistory,
}: BatchJobModalProps) {
  const { t } = useTranslation();
  const isEdit = job !== undefined;
  const { toast } = useNotify();
  const [values, setValues] = useState<FormValues>(() => toFormValues(job));
  const { errors, setError, clearError, checkRequired, applyApiError } = useFieldErrors<FieldKey>();

  const createJob = useCreateBatchJob();
  const updateJob = useUpdateBatchJob();

  const change = (patch: Partial<FormValues>) => {
    setValues((prev) => ({ ...prev, ...patch }));
    (Object.keys(patch) as (keyof FormValues)[]).forEach((key) => {
      if (key !== 'useYn' && key !== 'jobExpln') clearError(key);
    });
  };

  const submit = async () => {
    // E01: required values empty.
    if (!checkRequired(values, ['btchJobNm', 'clsNm', 'cronExpression'])) return;
    // E03: Cron format.
    if (!isValidCron(values.cronExpression)) {
      setError('cronExpression', t('messages.system.batch.invalidCron'));
      return;
    }

    const body: BatchJobSaveRequest = {
      btchJobNm: values.btchJobNm.trim(),
      clsNm: values.clsNm.trim(),
      cronExpression: values.cronExpression.trim(),
      scheduleVtlzYn: values.useYn === 'Y',
      jobExpln: values.jobExpln.trim() || undefined,
    };
    try {
      if (isEdit) {
        await updateJob.mutateAsync({ jobName: job.btchJobNm, body });
        toast.success(SYS_MESSAGES.updated);
      } else {
        await createJob.mutateAsync(body);
        toast.success(SYS_MESSAGES.registered);
      }
      onClose();
    } catch (error) {
      const handled = applyApiError(error, {
        // E02: duplicate job name.
        BAT002: ['btchJobNm', t('messages.system.batch.duplicate')],
        BAT004: ['cronExpression', t('messages.system.batch.invalidCron')],
      });
      if (!handled) toast.error(errorMessage(error));
    }
  };

  // Edit: [Execution History] on the left of the footer, [Cancel] [Edit] on the right.
  const leftActions = isEdit && (
    <SysButton onClick={() => onOpenHistory(job.btchJobNm)}>
      {t('system.executionHistory')}
    </SysButton>
  );

  return (
    <SysFormModal
      open
      title={isEdit ? t('system.editBatch') : t('system.registerBatch')}
      submitText={isEdit ? t('common.edit') : t('common.register')}
      onSubmit={canWrite ? submit : undefined}
      submitting={createJob.isPending || updateJob.isPending}
      onCancel={onClose}
      leftActions={leftActions}
      width={1200}
    >
      <SysFieldGrid columns={2}>
        <SysField label={t('system.jobName')} required error={errors.btchJobNm}>
          <TextInput
            value={values.btchJobNm}
            maxLength={100}
            disabled={isEdit || !canWrite}
            onChange={(e) => change({ btchJobNm: e.target.value })}
          />
        </SysField>
        <SysField label={t('system.className')} required error={errors.clsNm}>
          <TextInput
            value={values.clsNm}
            maxLength={100}
            disabled={isEdit || !canWrite}
            onChange={(e) => change({ clsNm: e.target.value })}
          />
        </SysField>
        <SysField label={t('system.use')} required>
          <AppRadio.Group
            options={getUseYnRadioOptions()}
            value={values.useYn}
            disabled={!canWrite}
            onChange={(e) => change({ useYn: e.target.value as YesNo })}
          />
        </SysField>
        <SysField label={t('system.cron')} required error={errors.cronExpression}>
          <TextInput
            value={values.cronExpression}
            placeholder={t('common.exampleValue', { value: '0 0 3 * * *' })}
            maxLength={CRON_MAX_LENGTH}
            disabled={!canWrite}
            // Only digits, `*`, `/` and spaces can be typed (or pasted).
            onChange={(e) => change({ cronExpression: toCronInput(e.target.value) })}
          />
        </SysField>
        <SysField label={t('system.description')} span="full">
          <TextInput
            value={values.jobExpln}
            maxLength={500}
            disabled={!canWrite}
            onChange={(e) => change({ jobExpln: e.target.value })}
          />
        </SysField>
      </SysFieldGrid>
    </SysFormModal>
  );
}
