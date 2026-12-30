import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import AppRadio from '@/components/inputs/AppRadio';
import TextInput from '@/components/inputs/TextInput';
import { useNotify } from '@/hooks/use-notify';
import { ROLE_DUPLICATED, ROLE_GROUP_DUPLICATED } from '@/api/system/role-group-api';
import type { Role, RoleGroup, YesNo } from '@/api/system/role-group-api';
import { SysField, SysFieldGrid, SysFormModal } from '@/components/common/sys-ui/SysFormUi';
import { getUseYnRadioOptions } from '@/config/sys-constants';
import { SYS_MESSAGES } from '@/config/sys-messages';
import { useFieldErrors } from '@/hooks/use-field-errors';
import { errorMessage } from '@/utils/system-utils';
import { useSaveRole, useSaveRoleGroup } from './use-role-groups';

// User Group Management - Register/Edit popup (VPA090203P01), for a user group or a group role.

export type RoleGroupModalTarget =
  | { kind: 'group'; record?: RoleGroup }
  | { kind: 'role'; roleGroupId: string; record?: Role };

interface RoleGroupModalProps {
  target: RoleGroupModalTarget;
  canWrite: boolean;
  onClose: () => void;
}

interface Form {
  id: string;
  name: string;
  useYn: YesNo;
}

type Field = keyof Form;

const GROUP_ID_PATTERN = /^RG\d{5}$/;

export default function RoleGroupModal({ target, canWrite, onClose }: RoleGroupModalProps) {
  const { t } = useTranslation();
  const isGroup = target.kind === 'group';
  const isEdit = target.record !== undefined;
  const title = isGroup
    ? t(isEdit ? 'system.editUserGroup' : 'system.registerUserGroup')
    : t(isEdit ? 'system.editRole' : 'system.registerRole');
  const { toast } = useNotify();
  const { errors, setError, clearError, checkRequired, applyApiError } = useFieldErrors<Field>();
  const saveGroup = useSaveRoleGroup();
  const saveRole = useSaveRole();

  const [form, setForm] = useState<Form>(() => {
    if (target.kind === 'group') {
      return {
        id: target.record?.roleGroupId ?? '',
        name: target.record?.roleGroupNm ?? '',
        useYn: target.record?.useYn ?? 'Y',
      };
    }
    return {
      id: target.record?.roleId ?? '',
      name: target.record?.roleNm ?? '',
      useYn: target.record?.useYn ?? 'Y',
    };
  });

  const change = (patch: Partial<Form>) => {
    setForm((prev) => ({ ...prev, ...patch }));
    (Object.keys(patch) as Field[]).forEach(clearError);
  };

  const handleSubmit = async () => {
    if (!checkRequired(form, ['id', 'name', 'useYn'])) return;
    const id = form.id.trim();
    if (isGroup && !isEdit && !GROUP_ID_PATTERN.test(id)) {
      setError('id', t('messages.system.userGroup.groupIdPattern'));
      return;
    }
    try {
      if (target.kind === 'group') {
        await saveGroup.mutateAsync({
          isEdit,
          request: { roleGroupId: id, roleGroupNm: form.name.trim(), useYn: form.useYn },
        });
      } else {
        await saveRole.mutateAsync({
          isEdit,
          request: {
            roleId: id,
            roleNm: form.name.trim(),
            // The group of a role cannot change.
            roleGroupId: target.record?.roleGroupId ?? target.roleGroupId,
            useYn: form.useYn,
          },
        });
      }
      toast.success(isEdit ? SYS_MESSAGES.updated : SYS_MESSAGES.registered);
      onClose();
    } catch (e) {
      const handled = applyApiError(e, {
        [isGroup ? ROLE_GROUP_DUPLICATED : ROLE_DUPLICATED]: [
          'id',
          SYS_MESSAGES.duplicate(t('messages.sys.items.id')),
        ],
      });
      if (!handled) toast.error(errorMessage(e));
    }
  };

  return (
    <SysFormModal
      open
      width={500}
      title={title}
      submitText={isEdit ? t('common.edit') : t('common.register')}
      onSubmit={canWrite ? () => void handleSubmit() : undefined}
      submitting={saveGroup.isPending || saveRole.isPending}
      onCancel={onClose}
    >
      <SysFieldGrid columns={1}>
        <SysField
          label={isGroup ? t('system.groupId') : t('system.roleId')}
          required
          error={errors.id}
        >
          <TextInput
            value={form.id}
            maxLength={7}
            disabled={isEdit || !canWrite}
            placeholder=""
            onChange={(e) =>
              change({ id: isGroup ? e.target.value.trim().toUpperCase() : e.target.value.trim() })
            }
          />
        </SysField>
        <SysField
          label={isGroup ? t('system.groupName') : t('system.roleName')}
          required
          error={errors.name}
        >
          <TextInput
            value={form.name}
            maxLength={100}
            disabled={!canWrite}
            onChange={(e) => change({ name: e.target.value })}
          />
        </SysField>
        <SysField label={t('system.use')} required error={errors.useYn}>
          <AppRadio.Group
            options={getUseYnRadioOptions()}
            value={form.useYn}
            disabled={!canWrite}
            onChange={(e) => change({ useYn: e.target.value as YesNo })}
          />
        </SysField>
      </SysFieldGrid>
    </SysFormModal>
  );
}
