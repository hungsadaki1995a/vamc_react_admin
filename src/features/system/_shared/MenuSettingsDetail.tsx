import { useTranslation } from 'react-i18next';
import AppRadio from '@/components/inputs/AppRadio';
import TextInput from '@/components/inputs/TextInput';
import type { YesNo } from '@/api/system/menu-setting-api';
import { SysButton } from '@/components/common/sys-ui/SysListUi';
import { SysField, SysFieldGrid } from '@/components/common/sys-ui/SysFormUi';
import { getUseYnRadioOptions } from '@/config/sys-constants';
import type { FieldErrors } from '@/hooks/use-field-errors';
import type { MenuForm, MenuFormKey } from './menu-settings-form';
import styles from './menu-settings.module.scss';

// Right panel of Menu Settings: title, location and the fields of the selected menu.
// Web (W) and Admin (A) alike: Menu Code | Parent Menu Code, Menu Level | Menu Order, Menu Name (VN) | (EN), Label Key, Use.

/** Read-only fields set by the menu's place in the tree. */
export interface MenuPosition {
  /** '-' for a top menu. */
  parentCd: string;
  level: number;
  order: number;
}

interface MenuSettingsDetailProps {
  /** false = nothing selected. */
  active: boolean;
  isNew: boolean;
  title: string;
  location: string;
  position: MenuPosition;
  form: MenuForm;
  errors: FieldErrors<MenuFormKey>;
  canWrite: boolean;
  /** True for fixed menus (Web Home) whose Use status must stay Active. */
  useLocked?: boolean;
  saving: boolean;
  onChange: (patch: Partial<MenuForm>) => void;
  onCancel: () => void;
  onSave: () => void;
}

export default function MenuSettingsDetail({
  active,
  isNew,
  title,
  location,
  position,
  form,
  errors,
  canWrite,
  useLocked = false,
  saving,
  onChange,
  onCancel,
  onSave,
}: MenuSettingsDetailProps) {
  const { t } = useTranslation();
  if (!active) {
    return (
      <div className={styles.detailPanel} data-empty>
        {t('messages.system.menu.emptyDetail')}
      </div>
    );
  }

  const readOnly = !canWrite;

  const menuCodeField = (
    <SysField label={t('system.menuCode')} required error={errors.menuCd}>
      {/* Cannot be changed after saving. */}
      <TextInput
        value={form.menuCd}
        maxLength={9}
        disabled={!isNew || readOnly}
        onChange={(e) => onChange({ menuCd: e.target.value.trim().toUpperCase() })}
      />
    </SysField>
  );

  const activeField = (
    <SysField label={t('system.use')} required span={2} error={errors.useYn}>
      <AppRadio.Group
        options={getUseYnRadioOptions()}
        value={form.useYn}
        disabled={readOnly || useLocked}
        onChange={(e) => onChange({ useYn: e.target.value as YesNo })}
      />
    </SysField>
  );

  const nameFields = (
    <>
      <SysField label={t('system.menuNameVn')} required error={errors.menuNmVn}>
        <TextInput
          value={form.menuNmVn}
          maxLength={1000}
          disabled={readOnly}
          onChange={(e) => onChange({ menuNmVn: e.target.value })}
        />
      </SysField>
      <SysField label={t('system.menuNameEn')} required error={errors.menuNmEn}>
        <TextInput
          value={form.menuNmEn}
          maxLength={1000}
          disabled={readOnly}
          onChange={(e) => onChange({ menuNmEn: e.target.value })}
        />
      </SysField>
    </>
  );

  const labelKeyField = (
    <SysField label={t('system.labelKey')} required span={2} error={errors.lblCd}>
      <TextInput
        value={form.lblCd}
        maxLength={100}
        disabled={readOnly}
        onChange={(e) => onChange({ lblCd: e.target.value.trim() })}
      />
    </SysField>
  );

  return (
    <div className={styles.detailPanel}>
      <div className={styles.detailHeader}>
        <h2 className={styles.detailTitle}>{title}</h2>
        <p className={styles.detailLocation}>
          {t('system.location')} {location || '-'}
        </p>
      </div>

      <SysFieldGrid columns={2}>
        {menuCodeField}
        <SysField label={t('system.parentMenuCode')}>
          <TextInput value={position.parentCd} disabled />
        </SysField>
        <SysField label={t('system.menuLevel')}>
          <TextInput value={String(position.level)} disabled />
        </SysField>
        <SysField label={t('system.menuOrder')}>
          <TextInput value={String(position.order)} disabled />
        </SysField>
        {nameFields}
        {labelKeyField}
        {activeField}
      </SysFieldGrid>

      {canWrite && (
        <div className={styles.detailFooter}>
          <SysButton look="outline" disabled={saving} onClick={onCancel}>
            {t('common.cancel')}
          </SysButton>
          <SysButton look="primary" loading={saving} onClick={onSave}>
            {t('common.save')}
          </SysButton>
        </div>
      )}
    </div>
  );
}
