import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import dayjs, { type Dayjs } from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import type { AppDatePickerProps } from '@/components/inputs/AppDatePicker';
import { SYS_DATE_FORMAT } from '@/config/sys-constants';
import i18n from '@/lib/i18n';

dayjs.extend(customParseFormat);

export const MIN_VALID_YEAR = 1900;
export const MAX_VALID_YEAR = 2100;

export const isOutOfYearRange = (date: Dayjs) =>
  date.year() < MIN_VALID_YEAR || date.year() > MAX_VALID_YEAR;

/** Check a DD-MM-YYYY string against the allowed year window (1900–2100). */
export function dateYearError(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const date = dayjs(value, SYS_DATE_FORMAT, true);
  if (!date.isValid()) return i18n.t('messages.npl.validation.date');
  if (isOutOfYearRange(date)) {
    return i18n.t('messages.npl.validation.yearRange', {
      min: MIN_VALID_YEAR,
      max: MAX_VALID_YEAR,
    });
  }
  return undefined;
}

export type DateOrderMessageKey =
  | 'messages.npl.validation.range'
  | 'messages.npl.validation.disbBeforeContract'
  | 'messages.npl.validation.balanceBeforeDisb'
  | 'messages.npl.validation.balanceBeforeContract'
  | 'messages.npl.validation.endBeforeContract';

/** Validate that `earlier <= later` when both DD-MM-YYYY dates are valid. */
export function dateOrderError(
  earlier: string | undefined,
  later: string | undefined,
  messageKey: DateOrderMessageKey = 'messages.npl.validation.range',
): string | undefined {
  if (!earlier || !later) return undefined;
  const a = dayjs(earlier, SYS_DATE_FORMAT, true);
  const b = dayjs(later, SYS_DATE_FORMAT, true);
  if (!a.isValid() || !b.isValid()) return undefined;
  return a.isAfter(b, 'day') ? i18n.t(messageKey) : undefined;
}

/** Validate that a DD-MM-YYYY date is not in the future (<= today). */
export function notFutureDateError(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const date = dayjs(value, SYS_DATE_FORMAT, true);
  if (!date.isValid()) return undefined;
  return date.isAfter(dayjs(), 'day') ? i18n.t('messages.npl.validation.futureDate') : undefined;
}

type DateIssue = 'date' | 'range' | 'yearRange';
export type DateInputProps = Pick<
  AppDatePickerProps,
  'preserveInvalidOnBlur' | 'onBlur' | 'onCalendarChange' | 'status'
>;

/** AntD only commits valid dates. Keep invalid text visible and prevent saving the previous date. */
export function useDateValidation() {
  const { t } = useTranslation();
  const [issues, setIssues] = useState<Record<string, DateIssue | undefined>>({});
  const report = (key: string, issue?: DateIssue) => {
    setIssues((current) => (current[key] === issue ? current : { ...current, [key]: issue }));
  };
  const inputProps = (key: string, outsideRange?: (date: Dayjs) => boolean): DateInputProps => ({
    preserveInvalidOnBlur: true,
    status: issues[key] ? 'error' : undefined,
    onBlur: (event) => {
      if (!(event.target instanceof HTMLInputElement)) return;
      const text = event.target.value;
      const date = dayjs(text, SYS_DATE_FORMAT, true);
      if (text && !date.isValid()) report(key, 'date');
      else if (text && isOutOfYearRange(date)) report(key, 'yearRange');
      else if (text && outsideRange?.(date)) report(key, 'range');
      else report(key);
    },
    onCalendarChange: (date) => {
      if (!date) {
        report(key);
        return;
      }
      if (!Array.isArray(date)) {
        if (isOutOfYearRange(date)) report(key, 'yearRange');
        else if (outsideRange?.(date)) report(key, 'range');
        else report(key);
      }
    },
  });
  const error = (key: string) => {
    const issue = issues[key];
    if (!issue) return undefined;
    return issue === 'yearRange'
      ? t('messages.npl.validation.yearRange', { min: MIN_VALID_YEAR, max: MAX_VALID_YEAR })
      : t(`messages.npl.validation.${issue}`);
  };
  return { inputProps, error, reset: () => setIssues({}) };
}
