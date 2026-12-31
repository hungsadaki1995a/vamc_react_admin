import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import { useNotify } from '@/hooks/use-notify';
import { SYS_MESSAGES } from '@/config/sys-messages';
import { errorMessage } from '@/utils/system-utils';
import AppDatePicker from '@/components/inputs/AppDatePicker';
import TextArea from '@/components/inputs/TextArea';
import TextInput from '@/components/inputs/TextInput';
import { useFieldErrors } from '@/hooks/use-field-errors';
import { SysField, SysFieldGrid, SysFormModal } from '@/components/common/sys-ui/SysFormUi';
import type { FeeSchedule } from '@/api/system/fee-api';
import { API_DATE_DMY, SYS_DATE_FORMAT } from '@/config/sys-constants';
import { useFeeSchedule, useSaveFeeSchedule } from './use-fees';
import styles from './fee-management.module.scss';

// Fee Management - Fee Schedule popup (VPA090103P02): one shared record shown at the bottom of the
// user Fee Guide (VPW03020601). Loads GET /platform/fees/schedule, then shows Effective Date / Basis /
// Basis (English) / Notes.
// [Edit] is always enabled: E01 when Effective Date is empty, otherwise PUT /platform/fees/schedule and close.

dayjs.extend(customParseFormat);

interface FeeScheduleState {
  effectiveDate: Dayjs | null;
  basis: string;
  basisEn: string;
  notes: string;
}

interface FeeScheduleModalProps {
  canWrite: boolean;
  onClose: () => void;
}

/** API answer → form values; the API date is dd/MM/yyyy, an empty schedule gives an empty form. */
function toFormValues(schedule: FeeSchedule): FeeScheduleState {
  const date = schedule.effectiveDate ? dayjs(schedule.effectiveDate, API_DATE_DMY, true) : null;
  return {
    effectiveDate: date?.isValid() ? date : null,
    basis: schedule.basis ?? '',
    basisEn: schedule.basisEn ?? '',
    notes: schedule.notes ?? '',
  };
}

/** Loads the current schedule, then mounts the form with it. */
export default function FeeScheduleModal({ canWrite, onClose }: FeeScheduleModalProps) {
  const { t } = useTranslation();
  const { data: schedule, isFetching, isError } = useFeeSchedule();

  // Only the first load waits: a background refetch must not unmount the form and drop what the user typed.
  if (!schedule) {
    return (
      <SysFormModal open title={t('system.feeSchedule')} onCancel={onClose} width={700}>
        <LoadingSpinner spinning={isFetching}>
          <div className={styles.loading}>
            {isError ? t('messages.system.fee.scheduleLoadFailed') : null}
          </div>
        </LoadingSpinner>
      </SysFormModal>
    );
  }

  return <FeeScheduleForm schedule={schedule} canWrite={canWrite} onClose={onClose} />;
}

function FeeScheduleForm({
  schedule,
  canWrite,
  onClose,
}: FeeScheduleModalProps & { schedule: FeeSchedule }) {
  const { t } = useTranslation();
  const { toast } = useNotify();
  const saveSchedule = useSaveFeeSchedule();
  const [values, setValues] = useState<FeeScheduleState>(() => toFormValues(schedule));
  const { errors, clearError, checkRequired } = useFieldErrors<keyof FeeScheduleState>();
  const patch = (value: Partial<FeeScheduleState>) => {
    setValues((prev) => ({ ...prev, ...value }));
    (Object.keys(value) as (keyof FeeScheduleState)[]).forEach(clearError);
  };

  const handleEdit = async () => {
    if (!checkRequired(values, ['effectiveDate']) || !values.effectiveDate) return;
    try {
      await saveSchedule.mutateAsync({
        effectiveDate: values.effectiveDate.format(API_DATE_DMY),
        basis: values.basis.trim(),
        basisEn: values.basisEn.trim(),
        notes: values.notes,
        // No field for it yet: sent back as stored, because an empty value removes the PDF.
        fileId: schedule.fileId,
      });
      toast.success(SYS_MESSAGES.updated);
      onClose();
    } catch (error) {
      // e.g. FEE007 when no fee item is registered yet: the server message says so.
      toast.error(errorMessage(error));
    }
  };

  return (
    <SysFormModal
      open
      title={t('system.feeSchedule')}
      submitText={t('common.edit')}
      onSubmit={canWrite ? () => void handleEdit() : undefined}
      submitting={saveSchedule.isPending}
      onCancel={onClose}
      width={700}
    >
      <SysFieldGrid columns={1}>
        <SysField label={t('system.effectiveDate')} required error={errors.effectiveDate}>
          <AppDatePicker
            className={styles.fullWidth}
            value={values.effectiveDate}
            format={SYS_DATE_FORMAT}
            placeholder="DD-MM-YYYY"
            onChange={(effectiveDate) => patch({ effectiveDate })}
          />
        </SysField>
        <SysField label={t('system.basis')}>
          <TextInput
            value={values.basis}
            maxLength={500}
            placeholder={t('system.eGDecisionNumberAndDate')}
            onChange={(e) => patch({ basis: e.target.value })}
          />
        </SysField>
        <SysField label={t('system.basisEnglish')}>
          <TextInput
            value={values.basisEn}
            maxLength={500}
            placeholder={t('system.basisEnglishPlaceholder')}
            onChange={(e) => patch({ basisEn: e.target.value })}
          />
        </SysField>
        <SysField label={t('system.notes')}>
          <TextArea
            rows={8}
            value={values.notes}
            maxLength={1000}
            onChange={(e) => patch({ notes: e.target.value })}
          />
        </SysField>
      </SysFieldGrid>
    </SysFormModal>
  );
}
