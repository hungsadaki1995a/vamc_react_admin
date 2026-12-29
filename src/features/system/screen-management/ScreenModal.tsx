import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import AppRadio from '@/components/inputs/AppRadio';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import { useNotify } from '@/hooks/use-notify';
import type { YesNo } from '@/api/system/code-group-api';
import type { ScreenItem, ScreenRequest, ScreenType } from '@/api/system/program-screen-api';
import { SysField, SysFieldGrid, SysFormModal } from '@/components/common/sys-ui/SysFormUi';
import { SysButton } from '@/components/common/sys-ui/SysListUi';
import { SYS_DIALOG_LABELS, SYS_MESSAGES } from '@/config/sys-messages';
import { useFieldErrors } from '@/hooks/use-field-errors';
import { useSysDialogs } from '@/hooks/use-sys-dialogs';
import { apiErrorCode, errorMessage } from '@/utils/system-utils';
import { getPopupOptions, getScreenTypeOptions } from './screen-constants';
import {
  useBusinessOptions,
  useCreateScreen,
  useDeleteScreen,
  useUpdateScreen,
} from './use-screens';
import styles from './screen-management.module.scss';

// VPA090402P01 Screen Register / Edit.

// Screen ID: letters, numbers and _ only. Other characters are silently dropped as they are typed or pasted.
const SCREEN_ID_PATTERN = /^[A-Za-z0-9_]+$/;
const SCREEN_ID_DISALLOWED = /[^A-Za-z0-9_]/g;

type Field =
  | 'sysSeCd'
  | 'menuCd'
  | 'scrnId'
  | 'scrnNm'
  | 'cmpntPathNm'
  | 'lblCd'
  | 'popupYn'
  | 'scrnExpln';

interface ScreenModalProps {
  /** null = register. */
  item: ScreenItem | null;
  canWrite: boolean;
  onClose: () => void;
}

export function ScreenModal({ item, canWrite, onClose }: ScreenModalProps) {
  const { t } = useTranslation();
  const isCreate = item === null;
  const { toast } = useNotify();
  const { confirm } = useSysDialogs();
  const { errors, setError, clearError, checkRequired, applyApiError } = useFieldErrors<Field>();
  const [values, setValues] = useState({
    sysSeCd: (item?.sysSeCd ?? 'W') as ScreenType,
    menuCd: item?.menuCd ?? '',
    scrnId: item?.scrnId ?? '',
    scrnNm: item?.scrnNm ?? '',
    cmpntPathNm: item?.cmpntPathNm ?? '',
    lblCd: item?.lblCd ?? '',
    popupYn: (item?.popupYn ?? 'N') as YesNo,
    scrnExpln: item?.scrnExpln ?? '',
  });
  const businessOptions = useBusinessOptions(values.sysSeCd);
  const createScreen = useCreateScreen();
  const updateScreen = useUpdateScreen();
  const deleteScreen = useDeleteScreen();
  const readOnly = !canWrite;

  const change = <K extends Field>(key: K, value: (typeof values)[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    clearError(key);
  };

  const changeType = (type: ScreenType) => {
    // Business options belong to one type: clear the business when the type changes.
    setValues((prev) => ({ ...prev, sysSeCd: type, menuCd: '' }));
    clearError('sysSeCd');
    clearError('menuCd');
  };

  const handleSubmit = async () => {
    if (!checkRequired(values, ['sysSeCd', 'menuCd', 'scrnId', 'scrnNm', 'cmpntPathNm', 'popupYn']))
      return;
    if (isCreate && !SCREEN_ID_PATTERN.test(values.scrnId.trim())) {
      setError('scrnId', t('messages.system.screen.screenIdChars'));
      return;
    }
    const request: ScreenRequest = {
      sysSeCd: values.sysSeCd,
      menuCd: values.menuCd,
      scrnId: values.scrnId.trim(),
      scrnNm: values.scrnNm.trim(),
      cmpntPathNm: values.cmpntPathNm.trim(),
      lblCd: values.lblCd.trim() || undefined,
      popupYn: values.popupYn,
      scrnExpln: values.scrnExpln.trim() || undefined,
    };
    try {
      if (isCreate) {
        await createScreen.mutateAsync(request);
        toast.success(SYS_MESSAGES.registered);
      } else {
        await updateScreen.mutateAsync({
          scrnId: item.scrnId,
          request: { ...request, scrnId: item.scrnId },
        });
        toast.success(SYS_MESSAGES.updated);
      }
      onClose();
    } catch (e) {
      const handled = applyApiError(e, {
        SYS409: ['scrnId', SYS_MESSAGES.duplicate(t('messages.sys.items.screenId'))],
        SCR001: ['menuCd', t('messages.system.screen.businessInvalid')],
        SCR002: ['lblCd', t('messages.system.screen.labelKeyNotFound')],
        // Screen ID rejected by the server (not in the API spec yet): its own message, under the field.
        SCR004: ['scrnId', errorMessage(e)],
      });
      if (!handled) toast.error(errorMessage(e));
    }
  };

  const handleDelete = () => {
    if (!item) return;
    confirm({
      content: SYS_MESSAGES.confirmDelete(t('messages.sys.items.thisScreen')),
      okText: SYS_DIALOG_LABELS.delete,
      danger: true,
      onOk: async () => {
        try {
          await deleteScreen.mutateAsync(item.scrnId);
          toast.success(SYS_MESSAGES.deleted);
          onClose();
        } catch (e) {
          toast.error(
            apiErrorCode(e) === 'SYS409' ? t('messages.system.screen.hasLabels') : errorMessage(e),
          );
        }
      },
    });
  };

  return (
    <SysFormModal
      open
      title={isCreate ? t('system.registerScreen') : t('system.editScreen')}
      submitText={isCreate ? t('common.register') : t('common.edit')}
      onSubmit={canWrite ? () => void handleSubmit() : undefined}
      submitting={createScreen.isPending || updateScreen.isPending}
      onCancel={onClose}
      width={1200}
      leftActions={
        !isCreate &&
        canWrite && (
          <SysButton look="danger" loading={deleteScreen.isPending} onClick={handleDelete}>
            {t('common.delete')}
          </SysButton>
        )
      }
    >
      <SysFieldGrid columns={2}>
        <SysField label={t('system.type')} required error={errors.sysSeCd}>
          <AppRadio.Group
            options={getScreenTypeOptions()}
            value={values.sysSeCd}
            disabled={readOnly}
            onChange={(e) => changeType(e.target.value as ScreenType)}
          />
        </SysField>
        <SysField label={t('system.business')} required error={errors.menuCd}>
          <AppSelect
            className={styles.fullWidth}
            showSearch
            optionFilterProp="label"
            options={businessOptions}
            value={values.menuCd || undefined}
            placeholder={t('system.select')}
            disabled={readOnly}
            onChange={(v) => change('menuCd', String(v ?? ''))}
          />
        </SysField>
        <SysField label={t('system.screenId')} required error={errors.scrnId}>
          <TextInput
            value={values.scrnId}
            disabled={!isCreate || readOnly}
            maxLength={20}
            placeholder={t('common.exampleValue', { value: 'WB_AB_10000' })}
            onChange={(e) => change('scrnId', e.target.value.replace(SCREEN_ID_DISALLOWED, ''))}
          />
        </SysField>
        <SysField label={t('system.screenName')} required error={errors.scrnNm}>
          <TextInput
            value={values.scrnNm}
            maxLength={200}
            disabled={readOnly}
            onChange={(e) => change('scrnNm', e.target.value)}
          />
        </SysField>
        <SysField label={t('system.popup')} required error={errors.popupYn}>
          <AppRadio.Group
            options={getPopupOptions()}
            value={values.popupYn}
            disabled={readOnly}
            onChange={(e) => change('popupYn', e.target.value as YesNo)}
          />
        </SysField>
        <SysField label={t('system.componentPath')} required error={errors.cmpntPathNm}>
          <TextInput
            value={values.cmpntPathNm}
            maxLength={500}
            placeholder={t('common.exampleValue', { value: '/about/vamc/ceo' })}
            disabled={readOnly}
            onChange={(e) => change('cmpntPathNm', e.target.value)}
          />
        </SysField>
        <SysField label={t('system.labelKey')} error={errors.lblCd}>
          <TextInput
            value={values.lblCd}
            maxLength={100}
            disabled={readOnly}
            onChange={(e) => change('lblCd', e.target.value)}
          />
        </SysField>
        <SysField label={t('system.remarks')} error={errors.scrnExpln}>
          <TextInput
            value={values.scrnExpln}
            maxLength={4000}
            disabled={readOnly}
            onChange={(e) => change('scrnExpln', e.target.value)}
          />
        </SysField>
      </SysFieldGrid>
    </SysFormModal>
  );
}
