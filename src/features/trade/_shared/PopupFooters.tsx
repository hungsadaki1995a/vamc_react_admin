import { useTranslation } from 'react-i18next';
import ActionButton from '@/components/common/actions/ActionButton';
import parts from './application-parts.module.scss';

// Footer buttons of the Details and Register / Edit popups (Figma v0.8). The loading popup draws the same footer as
// the loaded one, so no button appears, moves or changes its label once the record is there.

/** [Close] and, while the record is not finished, [Edit]. */
export function DetailFooter({
  canEdit,
  loading,
  onClose,
  onEdit,
}: {
  canEdit: boolean;
  loading?: boolean;
  onClose: () => void;
  onEdit: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className={parts.footer}>
      <ActionButton intent="primary" appearance="outlined" onClick={onClose}>
        {t('messages.dialog.close')}
      </ActionButton>
      {canEdit && (
        <ActionButton intent="primary" appearance="filled" disabled={loading} onClick={onEdit}>
          {t('common.edit')}
        </ActionButton>
      )}
    </div>
  );
}

/** [Cancel] and [Save]; `register` names the second one [Register]. */
export function EditFooter({
  register,
  saving,
  disabled,
  onCancel,
  onSave,
}: {
  register?: boolean;
  saving?: boolean;
  disabled?: boolean;
  onCancel: () => void;
  onSave?: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className={parts.footer}>
      <ActionButton intent="primary" appearance="outlined" onClick={onCancel}>
        {t('messages.dialog.cancel')}
      </ActionButton>
      <ActionButton
        intent="primary"
        appearance="filled"
        loading={saving}
        disabled={disabled}
        onClick={onSave}
      >
        {register ? t('trade.common.register') : t('common.save')}
      </ActionButton>
    </div>
  );
}
