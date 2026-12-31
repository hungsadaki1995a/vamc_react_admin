import { useState } from 'react';
import { flushSync } from 'react-dom';
import TextInput from '@/components/inputs/TextInput';
import { decimalText } from '../_shared/numeric-validation';
import { formatMoney, parseMoney } from './npl-utils';

interface AmountInputProps {
  /** Plain number, e.g. "1234.5". */
  value: string;
  currency: string;
  onChange: (value: string) => void;
  /** Right-aligned (Proposed Sale Price). */
  alignRight?: boolean;
  placeholder?: string;
  invalid?: boolean;
}

/** Amount shown in the currency's format, plain digits while it is being typed (so the caret does not jump). */
export default function AmountInput({
  value,
  currency,
  onChange,
  alignRight = false,
  placeholder = 'Enter',
  invalid,
}: AmountInputProps) {
  const [editing, setEditing] = useState(false);
  return (
    <TextInput
      variant={alignRight ? 'sum' : 'default'}
      inputMode="decimal"
      placeholder={placeholder}
      maxLength={invalid === undefined ? 24 : undefined}
      status={invalid ? 'error' : undefined}
      value={editing || invalid || !value ? value : formatMoney(value, currency)}
      onFocus={(event) => {
        const input = event.target;
        const allSelected = input.selectionStart === 0 && input.selectionEnd === input.value.length;
        // Swap to plain digits at once and keep a Tab-in selection, so Delete or typing replaces the whole amount.
        flushSync(() => setEditing(true));
        if (allSelected) input.select();
      }}
      onBlur={() => setEditing(false)}
      onChange={(event) => {
        const raw = event.target.value;
        if (invalid === undefined) return onChange(parseMoney(raw, currency));
        // Only a paste can carry display grouping. Never reinterpret a typed decimal as thousands.
        if ((event.nativeEvent as InputEvent).inputType === 'insertFromPaste') {
          if (currency === 'VND' && /^\d{1,3}(?:\.\d{3})+$/.test(raw))
            return onChange(raw.replaceAll('.', ''));
          if (currency !== 'VND' && /^\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/.test(raw))
            return onChange(raw.replaceAll(',', ''));
        }
        onChange(currency === 'VND' ? raw : decimalText(raw));
      }}
    />
  );
}
