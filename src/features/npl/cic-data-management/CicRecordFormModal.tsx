import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import AppDatePicker from '@/components/inputs/AppDatePicker';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import {
  SysField,
  SysFieldGrid,
  SysFormModal,
  SysFormSection,
} from '@/components/common/sys-ui/SysFormUi';
import { SYS_MESSAGES } from '@/config/sys-messages';
import { useNotify } from '@/hooks/use-notify';
import type { CicField, CicRecord, CicSheetConfig } from './cic-fields';
import {
  CIC_DATE_FORMAT,
  CIC_LABEL_WIDTH,
  CIC_POPUP_WIDTH,
  parseCicDate,
  sameKey,
  visibleSections,
} from './cic-utils';

// CIC Data Register/Edit (VPA040100P02): the Integrated Form debt (50) / collateral asset (61) columns.
// No. is auto-numbered; the key (debt: Credit Institution Branch Code + Loan Contract No. + Debt Assumption
// Agreement No. / collateral: Credit Institution Branch Code + Credit Collateral Code + Credit Contract No.) is
// required and read only in edit mode. Registering an existing key overwrites it after C01 (last applied wins).

/** Numbers: digits, thousands / decimal separators and a minus sign. */
const NUMBER_DISALLOWED = /[^0-9.,-]/g;
const TEXT_MAX = 200;

interface CicRecordFormModalProps {
  config: CicSheetConfig;
  /** Edit mode; omitted = register mode. */
  record?: CicRecord;
  /** Current rows, for the next No. and the duplicate key check. */
  records: CicRecord[];
  onSaved: (record: CicRecord) => void;
  onClose: () => void;
}

export default function CicRecordFormModal({
  config,
  record,
  records,
  onSaved,
  onClose,
}: CicRecordFormModalProps) {
  const { t } = useTranslation();
  const { toast, dialog } = useNotify();
  const editing = Boolean(record);
  const [values, setValues] = useState<Record<string, string>>(record?.values ?? {});
  const [errors, setErrors] = useState<Record<string, string>>({});

  const sections = visibleSections(config, values);

  const change = (key: string, value: string) => {
    setValues((current) => ({ ...current, [key]: value }));
    if (errors[key]) setErrors(({ [key]: _cleared, ...rest }) => rest);
  };

  /** E01 for every empty required (*) item of the shown areas, under its field. */
  const validate = (): boolean => {
    const next: Record<string, string> = {};
    for (const section of sections) {
      for (const key of section.fields) {
        const field = config.fields[key];
        const required = field.required || config.keyFields.includes(key);
        if (required && !(values[key] ?? '').trim()) {
          next[key] = t('messages.npl.cicRequired', { item: field.formLabel ?? field.label });
        }
      }
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  /** Values of the shown areas only: a changed Customer Type / Collateral Type Code drops the other area. */
  const shownValues = (): Record<string, string> => {
    const shown = new Set(sections.flatMap((section) => section.fields));
    return Object.fromEntries(
      Object.entries(values)
        .filter(([key, value]) => shown.has(key) && value.trim() !== '')
        .map(([key, value]) => [key, value.trim()]),
    );
  };

  const handleSubmit = () => {
    if (!validate()) return;
    const saved = shownValues();
    if (record) {
      onSaved({ ...record, values: saved });
      toast.success(SYS_MESSAGES.updated);
      return;
    }
    const existing = records.find((candidate) =>
      sameKey(candidate.values, saved, config.keyFields),
    );
    if (existing) {
      // C01: same key already registered → overwrite with the entered values.
      dialog.confirm({
        content: t('messages.npl.cicOverwrite'),
        okText: t('messages.npl.cicOverwriteOk'),
        cancelText: t('common.cancel'),
        onOk: () => {
          onSaved({ ...existing, values: saved });
          toast.success(SYS_MESSAGES.updated);
        },
      });
      return;
    }
    const nextNo = records.reduce((max, candidate) => Math.max(max, candidate.no), 0) + 1;
    onSaved({ id: `${config.sheet}-${Date.now()}`, no: nextNo, values: saved });
    toast.success(SYS_MESSAGES.registered);
  };

  const renderControl = (key: string, field: CicField) => {
    if (key === 'no') {
      return (
        <TextInput value={record ? String(record.no) : ''} placeholder="Auto-numbered" disabled />
      );
    }
    const value = values[key] ?? '';
    const disabled = editing && config.keyFields.includes(key);
    if (field.type === 'select') {
      return (
        <AppSelect<string>
          value={value || undefined}
          placeholder="Select"
          allowClear
          disabled={disabled}
          options={(field.options ?? []).map((option) => ({ value: option, label: option }))}
          onChange={(next) => change(key, next ?? '')}
        />
      );
    }
    if (field.type === 'date') {
      return (
        <AppDatePicker
          value={parseCicDate(value)}
          format={CIC_DATE_FORMAT}
          placeholder="DD-MM-YYYY"
          disabled={disabled}
          onChange={(date) => change(key, date ? date.format(CIC_DATE_FORMAT) : '')}
        />
      );
    }
    return (
      <TextInput
        value={value}
        placeholder="Enter"
        maxLength={TEXT_MAX}
        disabled={disabled}
        onChange={(event) =>
          change(
            key,
            field.type === 'number'
              ? event.target.value.replace(NUMBER_DISALLOWED, '')
              : event.target.value,
          )
        }
      />
    );
  };

  return (
    <SysFormModal
      open
      title={editing ? 'CIC Data Edit' : 'CIC Data Register'}
      width={CIC_POPUP_WIDTH}
      submitText={editing ? 'Edit' : 'Register'}
      onSubmit={handleSubmit}
      onCancel={onClose}
    >
      {sections.map((section) => (
        <SysFormSection key={section.title} title={section.formTitle ?? section.title}>
          <SysFieldGrid labelWidth={CIC_LABEL_WIDTH}>
            {section.fields.map((key) => {
              const field = config.fields[key];
              return (
                <SysField
                  key={key}
                  label={field.formLabel ?? field.label}
                  required={field.required || config.keyFields.includes(key)}
                  error={errors[key]}
                >
                  {renderControl(key, field)}
                </SysField>
              );
            })}
            {/* Odd item count: the design closes the row with an empty label | value pair. */}
            {section.fields.length % 2 === 1 && <SysField label="">{null}</SysField>}
          </SysFieldGrid>
        </SysFormSection>
      ))}
    </SysFormModal>
  );
}
