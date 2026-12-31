import { useState } from 'react';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { search as searchIcon } from '@/assets/images';
import AppDatePicker from '@/components/inputs/AppDatePicker';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import type { CodeSelectOption } from '@/hooks/use-common-codes';
import { decimalText, numericError } from '../_shared/numeric-validation';
import type { DateInputProps } from '../_shared/use-date-validation';
import type { CicField } from './cic-fields';
import { CIC_DATE_FORMAT, formatAmount, parseAmount, parseCicDate, toCicDate } from './cic-utils';
import styles from './cic-data-management.module.scss';

// Input of one Integrated Form item in the register/edit popup, by field type.

interface CicFieldInputProps {
  fieldKey?: string;
  field: CicField;
  dateProps?: DateInputProps;
  value: string;
  disabled: boolean;
  invalid?: boolean;
  /** Options of a select item. */
  options: CodeSelectOption[];
  onChange: (value: string) => void;
  /** Branch code: opens Creditor Search. */
  onPickBranch: () => void;
}

const SELECT_TYPES: CicField['type'][] = ['code', 'option', 'province', 'ward'];
/** Longer lists can be searched by name (economic sectors, provinces, wards…). */
const SEARCHABLE_FROM = 12;

export default function CicFieldInput({
  fieldKey,
  field,
  dateProps,
  value,
  disabled,
  invalid = false,
  options,
  onChange,
  onPickBranch,
}: CicFieldInputProps) {
  const { t } = useTranslation();
  const { type = 'text' } = field;
  if (SELECT_TYPES.includes(type)) {
    return (
      <AppSelect<string>
        value={value || undefined}
        placeholder={t('npl.common.select')}
        allowClear={!field.required}
        showSearch={options.length >= SEARCHABLE_FROM ? { optionFilterProp: 'label' } : false}
        disabled={disabled || options.length === 0}
        status={invalid ? 'error' : undefined}
        options={options}
        onChange={(next) => onChange(next ?? '')}
      />
    );
  }
  switch (type) {
    case 'date':
      return (
        <AppDatePicker
          {...dateProps}
          value={parseCicDate(value)}
          format={CIC_DATE_FORMAT}
          placeholder={CIC_DATE_FORMAT}
          disabled={disabled}
          onChange={(date) => onChange(toCicDate(date))}
        />
      );
    case 'branch':
      // Not typed: set only from Creditor Search, opened by the magnifier.
      return (
        <TextInput
          readOnly
          value={value}
          placeholder={t('npl.debtor.searchFiPlaceholder')}
          disabled={disabled}
          status={invalid ? 'error' : undefined}
          suffix={
            !disabled && (
              <button
                type="button"
                className={styles.searchIcon}
                aria-label={t('npl.debtor.searchFiPlaceholder')}
                onClick={onPickBranch}
              >
                <img src={searchIcon} alt="" width={16} height={16} />
              </button>
            )
          }
        />
      );
    case 'amount':
      return <CicAmountInput value={value} disabled={disabled} onChange={onChange} />;
    case 'readonly':
      return <TextInput value={value} disabled />;
    default:
      return (
        <TextInput
          value={value}
          placeholder={t('npl.common.enter')}
          status={invalid ? 'error' : undefined}
          inputMode={
            fieldKey === 'telNo'
              ? 'tel'
              : fieldKey === 'cccdNo' || fieldKey === 'rprIdNo'
                ? 'numeric'
                : type === 'text'
                  ? undefined
                  : type === 'decimal'
                    ? 'decimal'
                    : 'numeric'
          }
          maxLength={type === 'text' ? (field.max ?? 24) : undefined}
          disabled={disabled}
          onChange={(event) =>
            onChange(type === 'decimal' ? decimalText(event.target.value) : event.target.value)
          }
        />
      );
  }
}

/** Amount shown as 1.067,5, without thousands separators while it is being typed. */
function CicAmountInput({
  value,
  disabled,
  onChange,
}: Pick<CicFieldInputProps, 'value' | 'disabled' | 'onChange'>) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const invalid = numericError(value, 'decimal', 24);
  const unformatted = editing || !value || (value.split('.')[1]?.length ?? 0) > 6;
  return (
    <TextInput
      inputMode="decimal"
      placeholder={t('npl.common.enter')}
      status={invalid ? 'error' : undefined}
      disabled={disabled}
      value={invalid ? value : unformatted ? value.replace('.', ',') : formatAmount(value)}
      onFocus={(event) => {
        const input = event.target;
        const allSelected = input.selectionStart === 0 && input.selectionEnd === input.value.length;
        // Swap to plain digits at once and keep a Tab-in selection, so typing replaces the whole amount.
        flushSync(() => setEditing(true));
        if (allSelected) input.select();
      }}
      onBlur={() => setEditing(false)}
      onChange={(event) =>
        onChange(
          parseAmount(
            event.target.value,
            (event.nativeEvent as InputEvent).inputType === 'insertFromPaste',
          ),
        )
      }
    />
  );
}
