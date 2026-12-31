import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import dayjs, { type Dayjs } from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import type { AppDatePickerProps } from '@/components/inputs/AppDatePicker';
import { SYS_DATE_FORMAT } from '@/config/sys-constants';

dayjs.extend(customParseFormat);

type DateIssue = 'date' | 'range';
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
      else if (text && outsideRange?.(date)) report(key, 'range');
      else report(key);
    },
    onCalendarChange: (date) => {
      if (!date || (!Array.isArray(date) && !outsideRange?.(date))) report(key);
    },
  });
  const error = (key: string) => {
    const issue = issues[key];
    return issue && t(`messages.npl.validation.${issue}`);
  };
  return { inputProps, error, reset: () => setIssues({}) };
}
