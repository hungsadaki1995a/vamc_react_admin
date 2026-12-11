import { useTranslation } from 'react-i18next';
import AppRadio from '@/components/inputs/AppRadio';
import TextInput from '@/components/inputs/TextInput';
import type { YesNo } from '@/api/system/menu-setting-api';
import { SysButton } from '@/components/common/sys-ui/SysListUi';
import { SysField, SysFieldGrid } from '@/components/common/sys-ui/SysFormUi';
import { USE_YN_RADIO_OPTIONS } from '@/config/sys-constants';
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
    <SysField
      label="Menu Code"
      required
      error={errors.menuCd}
    >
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
    <SysField label="Use" required span={2} error={errors.useYn}>
      <AppRadio.Group
        options={USE_YN_RADIO_OPTIONS}
        value={form.useYn}
        disabled={readOnly}
        onChange={(e) => onChange({ useYn: e.target.value as YesNo })}
      />
    </SysField>
  );

  const nameFields = (
    <>
      <SysField label="Menu Name (VN)" required error={errors.menuNmVn}>
        <TextInput
          value={form.menuNmVn}
          maxLength={1000}
          disabled={readOnly}
          onChange={(e) => onChange({ menuNmVn: e.target.value })}
        />
      </SysField>
      <SysField label="Menu Name (EN)" required error={errors.menuNmEn}>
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
    <SysField label="Label Key" required span={2} error={errors.lblCd}>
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
        <p className={styles.detailLocation}>Location : {location || '-'}</p>
      </div>

      <SysFieldGrid columns={2}>
        {menuCodeField}
        <SysField label="Parent Menu Code">
          <TextInput value={position.parentCd} disabled />
        </SysField>
        <SysField label="Menu Level">
          <TextInput value={String(position.level)} disabled />
        </SysField>
        <SysField label="Menu Order">
          <TextInput value={String(position.order)} disabled />
        </SysField>
        {nameFields}
        {labelKeyField}
        {activeField}
      </SysFieldGrid>

      {canWrite && (
        <div className={styles.detailFooter}>
          <SysButton look="outline" disabled={saving} onClick={onCancel}>
            Cancel
          </SysButton>
          <SysButton look="primary" loading={saving} onClick={onSave}>
            Save
          </SysButton>
        </div>
      )}
    </div>
  );
}
