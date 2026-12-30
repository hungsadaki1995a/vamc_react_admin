import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import AppRadio from '@/components/inputs/AppRadio';
import TextInput from '@/components/inputs/TextInput';
import { useNotify } from '@/hooks/use-notify';
import type { CodeGroupItem, YesNo } from '@/api/system/code-group-api';
import { SysField, SysFieldGrid, SysFormModal } from '@/components/common/sys-ui/SysFormUi';
import { getUseYnRadioOptions } from '@/config/sys-constants';
import { SYS_MESSAGES } from '@/config/sys-messages';
import { useFieldErrors } from '@/hooks/use-field-errors';
import { errorMessage } from '@/utils/system-utils';
import { useCreateCodeGroup, useUpdateCodeGroup } from './use-common-codes';

// VPA090301P01 Common Code Group Register / Edit.

type Field = 'groupCd' | 'groupNm' | 'groupExpln' | 'useYn';

interface CodeGroupModalProps {
  /** null = register. */
  item: CodeGroupItem | null;
  canWrite: boolean;
  onClose: () => void;
}

export function CodeGroupModal({ item, canWrite, onClose }: CodeGroupModalProps) {
  const { t } = useTranslation();
  const isCreate = item === null;
  const { toast } = useNotify();
  const { errors, clearError, checkRequired, applyApiError } = useFieldErrors<Field>();
  const [values, setValues] = useState({
    groupCd: item?.groupCd ?? '',
    groupNm: item?.groupNm ?? '',
    groupExpln: item?.groupExpln ?? '',
    useYn: (item?.useYn ?? 'Y') as YesNo,
  });
  const createGroup = useCreateCodeGroup();
  const updateGroup = useUpdateCodeGroup();

  const change = <K extends Field>(key: K, value: (typeof values)[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    clearError(key);
  };

  const handleSubmit = async () => {
    if (!checkRequired(values, ['groupCd', 'groupNm', 'useYn'])) return;
    const groupNm = values.groupNm.trim();
    const groupExpln = values.groupExpln.trim() || undefined;
    try {
      if (isCreate) {
        await createGroup.mutateAsync({
          groupCd: values.groupCd.trim(),
          groupNm,
          groupExpln,
          useYn: values.useYn,
        });
        toast.success(SYS_MESSAGES.registered);
      } else {
        await updateGroup.mutateAsync({
          groupCd: item.groupCd,
          request: { groupNm, groupExpln, useYn: values.useYn },
        });
        toast.success(SYS_MESSAGES.updated);
      }
      onClose();
    } catch (e) {
      // The server answers CODE_GROUP_DUPLICATED (COD002 in the enum).
      const duplicate: [Field, string] = [
        'groupCd',
        SYS_MESSAGES.duplicate(t('messages.sys.items.code')),
      ];
      if (!applyApiError(e, { CODE_GROUP_DUPLICATED: duplicate, COD002: duplicate }))
        toast.error(errorMessage(e));
    }
  };

  return (
    <SysFormModal
      open
      title={isCreate ? t('system.registerCommonCodeGroup') : t('system.editCommonCodeGroup')}
      submitText={isCreate ? t('common.register') : t('common.edit')}
      onSubmit={canWrite ? () => void handleSubmit() : undefined}
      submitting={createGroup.isPending || updateGroup.isPending}
      onCancel={onClose}
      width={480}
    >
      <SysFieldGrid columns={1}>
        <SysField label={t('system.groupCode')} required error={errors.groupCd}>
          <TextInput
            value={values.groupCd}
            disabled={!isCreate}
            maxLength={100}
            onChange={(e) => change('groupCd', e.target.value)}
          />
        </SysField>
        <SysField label={t('system.groupName')} required error={errors.groupNm}>
          <TextInput
            value={values.groupNm}
            maxLength={100}
            onChange={(e) => change('groupNm', e.target.value)}
          />
        </SysField>
        <SysField label={t('system.groupDescription')} error={errors.groupExpln}>
          <TextInput
            value={values.groupExpln}
            maxLength={4000}
            onChange={(e) => change('groupExpln', e.target.value)}
          />
        </SysField>
        <SysField label={t('system.use')} required error={errors.useYn}>
          <AppRadio.Group
            options={getUseYnRadioOptions()}
            value={values.useYn}
            onChange={(e) => change('useYn', e.target.value as YesNo)}
          />
        </SysField>
      </SysFieldGrid>
    </SysFormModal>
  );
}
