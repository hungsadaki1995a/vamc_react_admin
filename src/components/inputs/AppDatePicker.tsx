import { DatePicker, type DatePickerProps } from 'antd';
import type { Dayjs } from 'dayjs';
import { useState, type CSSProperties, type ReactNode } from 'react';
import styles from './app-date-picker.module.scss';

export type AppDatePickerProps = Omit<DatePickerProps, 'multiple' | 'onChange'> & {
  onChange?: (date: Dayjs | null, dateString: string | string[]) => void;
};

/** [start, end]; either side may be empty. `null` once both are cleared. */
export type AppRangeValue = [Dayjs | null, Dayjs | null] | null;

type SharedPickerProps = Pick<
  DatePickerProps,
  'allowClear' | 'inputReadOnly' | 'size' | 'status' | 'variant' | 'getPopupContainer' | 'picker'
>;

type RangeInputProps = Pick<
  AppDatePickerProps,
  'preserveInvalidOnBlur' | 'onBlur' | 'onCalendarChange' | 'status'
>;

export type AppRangePickerProps = SharedPickerProps & {
  value?: AppRangeValue;
  inputProps?: [RangeInputProps, RangeInputProps];
  defaultValue?: AppRangeValue;
  onChange?: (dates: AppRangeValue, dateStrings: [string, string]) => void;
  /** Display format of both inputs (a single string). */
  format?: string;
  placeholder?: [string, string];
  /** Shown between the two calendars. */
  separator?: ReactNode;
  disabled?: boolean | [boolean, boolean];
  disabledDate?: (date: Dayjs) => boolean;
  /** Kept for RangePicker compatibility: each side can always be left empty. */
  allowEmpty?: [boolean, boolean];
  className?: string;
  style?: CSSProperties;
};

const DEFAULT_FORMAT = 'DD-MM-YYYY';

/** Date picker matching Figma Date Pickers specs (4042:25814 & 4050:30148). */
function AppDatePicker({ className, onChange, ...props }: AppDatePickerProps) {
  return (
    <DatePicker
      {...(props as DatePickerProps)}
      onChange={onChange as DatePickerProps['onChange']}
      className={[styles.root, className].filter(Boolean).join(' ')}
    />
  );
}

/**
 * Date range as two separate calendars ("start ~ end"), each with its own popup.
 * The end calendar cannot pick a day before the start, and the start cannot pick a day after the end.
 */
export function AppRangePicker({
  value,
  defaultValue = null,
  inputProps,
  onChange,
  format = DEFAULT_FORMAT,
  placeholder,
  separator = '~',
  disabled,
  disabledDate,
  allowEmpty: _allowEmpty,
  className,
  style,
  ...shared
}: AppRangePickerProps) {
  const [inner, setInner] = useState<AppRangeValue>(defaultValue);
  const range = value !== undefined ? value : inner;
  const start = range?.[0] ?? null;
  const end = range?.[1] ?? null;
  const [startDisabled, endDisabled] = Array.isArray(disabled) ? disabled : [disabled, disabled];

  const emit = (next: [Dayjs | null, Dayjs | null]) => {
    const nextValue: AppRangeValue = next[0] || next[1] ? next : null;
    if (value === undefined) setInner(nextValue);
    onChange?.(nextValue, [next[0]?.format(format) ?? '', next[1]?.format(format) ?? '']);
  };

  return (
    <div className={[styles.rangeGroup, className].filter(Boolean).join(' ')} style={style}>
      <AppDatePicker
        {...shared}
        className={styles.rangeInput}
        {...inputProps?.[0]}
        format={format}
        placeholder={placeholder?.[0]}
        disabled={startDisabled}
        value={start}
        disabledDate={(d) => !!disabledDate?.(d) || (!!end && d.isAfter(end, 'day'))}
        onChange={(d) => emit([d, end])}
      />
      <span className={styles.rangeSeparator}>{separator}</span>
      <AppDatePicker
        {...shared}
        className={styles.rangeInput}
        {...inputProps?.[1]}
        format={format}
        placeholder={placeholder?.[1]}
        disabled={endDisabled}
        value={end}
        disabledDate={(d) => !!disabledDate?.(d) || (!!start && d.isBefore(start, 'day'))}
        onChange={(d) => emit([start, d])}
      />
    </div>
  );
}

AppDatePicker.RangePicker = AppRangePicker;

export default AppDatePicker;
