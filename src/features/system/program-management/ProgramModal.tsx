import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import AppRadio from '@/components/inputs/AppRadio';
import Spinbox from '@/components/inputs/Spinbox';
import TextInput from '@/components/inputs/TextInput';
import { useNotify } from '@/hooks/use-notify';
import type { YesNo } from '@/api/system/code-group-api';
import type { ProgramItem, ProgramType } from '@/api/system/program-screen-api';
import { SysField, SysFieldGrid, SysFormModal } from '@/components/common/sys-ui/SysFormUi';
import { getUseYnRadioOptions } from '@/config/sys-constants';
import { SYS_MESSAGES } from '@/config/sys-messages';
import { useFieldErrors } from '@/hooks/use-field-errors';
import { errorMessage } from '@/utils/system-utils';
import { getProgramTypeOptions } from './program-constants';
import { useCreateProgram, useUpdateProgram } from './use-programs';

// VPA090401P01 Program Register / Edit.

type Field = 'prgrmCd' | 'menuCd' | 'prgrmSeCd' | 'prgrmSeq' | 'prgrmNm' | 'useYn' | 'prgrmExpln';

interface ProgramModalProps {
  /** null = register. */
  item: ProgramItem | null;
  canWrite: boolean;
  onClose: () => void;
}

export function ProgramModal({ item, canWrite, onClose }: ProgramModalProps) {
  const { t } = useTranslation();
  const isCreate = item === null;
  const { toast } = useNotify();
  const { errors, clearError, checkRequired, applyApiError } = useFieldErrors<Field>();
  const [values, setValues] = useState({
    prgrmCd: item?.prgrmCd ?? '',
    menuCd: item?.menuCd ?? '',
    prgrmSeCd: (item?.prgrmSeCd ?? 'PAGE') as ProgramType,
    prgrmSeq: (item?.prgrmSeq ?? null) as number | null,
    prgrmNm: item?.prgrmNm ?? '',
    useYn: (item?.useYn ?? 'Y') as YesNo,
    prgrmExpln: item?.prgrmExpln ?? '',
  });
  const createProgram = useCreateProgram();
  const updateProgram = useUpdateProgram();

  const change = <K extends Field>(key: K, value: (typeof values)[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    clearError(key);
  };

  const handleSubmit = async () => {
    if (!checkRequired(values, ['prgrmCd', 'menuCd', 'prgrmSeCd', 'prgrmSeq', 'prgrmNm', 'useYn']))
      return;
    const request = {
      prgrmCd: values.prgrmCd.trim(),
      menuCd: values.menuCd.trim(),
      prgrmSeCd: values.prgrmSeCd,
      prgrmSeq: values.prgrmSeq as number,
      prgrmNm: values.prgrmNm.trim(),
      prgrmExpln: values.prgrmExpln.trim() || undefined,
      useYn: values.useYn,
    };
    try {
      if (isCreate) {
        await createProgram.mutateAsync(request);
        toast.success(SYS_MESSAGES.registered);
      } else {
        await updateProgram.mutateAsync({
          prgrmCd: item.prgrmCd,
          request: { ...request, prgrmCd: item.prgrmCd },
        });
        toast.success(SYS_MESSAGES.updated);
      }
      onClose();
    } catch (e) {
      const handled = applyApiError(e, {
        SYS409: ['prgrmCd', SYS_MESSAGES.duplicate(t('messages.sys.items.programCode'))],
        SYS400: ['menuCd', t('messages.system.program.menuNotExist')],
      });
      if (!handled) toast.error(errorMessage(e));
    }
  };

  return (
    <SysFormModal
      open
      title={isCreate ? t('system.registerProgramInformation') : t('system.editProgramInformation')}
      submitText={isCreate ? t('common.register') : t('common.edit')}
      onSubmit={canWrite ? () => void handleSubmit() : undefined}
      submitting={createProgram.isPending || updateProgram.isPending}
      onCancel={onClose}
      width={1200}
    >
      <SysFieldGrid columns={3} labelWidth={130}>
        <SysField label={t('system.programCode')} required error={errors.prgrmCd}>
          <TextInput
            value={values.prgrmCd}
            disabled={!isCreate}
            maxLength={12}
            onChange={(e) => change('prgrmCd', e.target.value)}
          />
        </SysField>
        <SysField label={t('system.menuCode')} required error={errors.menuCd}>
          <TextInput
            value={values.menuCd}
            maxLength={9}
            placeholder={t('common.exampleValue', { value: 'A04000000' })}
            onChange={(e) => change('menuCd', e.target.value)}
          />
        </SysField>
        <SysField label={t('system.type')} required error={errors.prgrmSeCd}>
          <AppRadio.Group
            options={getProgramTypeOptions()}
            value={values.prgrmSeCd}
            onChange={(e) => change('prgrmSeCd', e.target.value as ProgramType)}
          />
        </SysField>
        <SysField label={t('common.order')} required error={errors.prgrmSeq}>
          <Spinbox
            value={values.prgrmSeq}
            min={1}
            max={99}
            precision={0}
            onChange={(v) => change('prgrmSeq', typeof v === 'number' ? v : null)}
          />
        </SysField>
        <SysField label={t('system.programName')} required error={errors.prgrmNm}>
          <TextInput
            value={values.prgrmNm}
            maxLength={100}
            onChange={(e) => change('prgrmNm', e.target.value)}
          />
        </SysField>
        <SysField label={t('system.use')} required error={errors.useYn}>
          <AppRadio.Group
            options={getUseYnRadioOptions()}
            value={values.useYn}
            onChange={(e) => change('useYn', e.target.value as YesNo)}
          />
        </SysField>
        <SysField label={t('system.programDescription')} span="full" error={errors.prgrmExpln}>
          <TextInput
            value={values.prgrmExpln}
            maxLength={4000}
            onChange={(e) => change('prgrmExpln', e.target.value)}
          />
        </SysField>
      </SysFieldGrid>
    </SysFormModal>
  );
}
