import { useState } from 'react';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';
import TextInput from '@/components/inputs/TextInput';
import { formatMoney, parseMoney } from './npl-utils';

interface AmountInputProps {
  /** Plain number, e.g. "1234.5". */
  value: string;
  currency: string;
  onChange: (value: string) => void;
  /** Right-aligned (Proposed Sale Price). */
  alignRight?: boolean;
  placeholder?: string;
}

/** Amount shown in the currency's format, plain digits while it is being typed (so the caret does not jump). */
export default function AmountInput({
  value,
  currency,
  onChange,
  alignRight = false,
  placeholder,
}: AmountInputProps) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  return (
    <TextInput
      variant={alignRight ? 'sum' : 'default'}
      inputMode="decimal"
      placeholder={placeholder ?? t('npl.management.enter')}
      maxLength={24}
      value={editing || !value ? value : formatMoney(value, currency)}
      onFocus={(event) => {
        const input = event.target;
        const allSelected = input.selectionStart === 0 && input.selectionEnd === input.value.length;
        // Swap to plain digits at once and keep a Tab-in selection, so Delete or typing replaces the whole amount.
        flushSync(() => setEditing(true));
        if (allSelected) input.select();
      }}
      onBlur={() => setEditing(false)}
      onChange={(event) => onChange(parseMoney(event.target.value, currency))}
    />
  );
}
