import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Dayjs } from 'dayjs';
import AppDatePicker from '@/components/inputs/AppDatePicker';
import AppSelect from '@/components/inputs/AppSelect';
import { SYS_DATE_FORMAT } from '@/config/sys-constants';
import styles from './auction.module.scss';

const pad = (n: number) => String(n).padStart(2, '0');
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const MINUTES = [0, 15, 30, 45];

/** Date + hour + minute of the Auction Schedule; the hour and minute picked before the date are kept. */
export default function DateTimeField({
  label,
  value,
  defaultHour = 0,
  invalid,
  onChange,
}: {
  label: string;
  value: Dayjs | null;
  defaultHour?: number;
  invalid?: boolean;
  onChange: (value: Dayjs | null) => void;
}) {
  const { t } = useTranslation();
  const [time, setTime] = useState({ hour: defaultHour, minute: 0 });
  const hour = value?.hour() ?? time.hour;
  const minute = value?.minute() ?? time.minute;
  // A saved time outside the quarter hours stays selectable.
  const minutes = MINUTES.includes(minute) ? MINUTES : [...MINUTES, minute].sort((a, b) => a - b);

  const change = (date: Dayjs | null, next: { hour: number; minute: number }) => {
    setTime(next);
    if (date || value) {
      onChange(date && date.hour(next.hour).minute(next.minute).second(0).millisecond(0));
    }
  };

  return (
    <div className={styles.dateTime}>
      <AppDatePicker
        aria-label={t('auction.dateTime.date', { label })}
        format={SYS_DATE_FORMAT}
        placeholder={SYS_DATE_FORMAT}
        value={value}
        status={invalid ? 'error' : undefined}
        onChange={(date) => change(date, { hour, minute })}
      />
      <AppSelect
        aria-label={t('auction.dateTime.hour', { label })}
        value={hour}
        options={HOURS.map((h) => ({
          value: h,
          label: t('auction.dateTime.hours', { value: pad(h) }),
        }))}
        onChange={(next) => change(value, { hour: next, minute })}
      />
      <AppSelect
        aria-label={t('auction.dateTime.minute', { label })}
        value={minute}
        options={minutes.map((m) => ({
          value: m,
          label: t('auction.dateTime.minutes', { value: pad(m) }),
        }))}
        onChange={(next) => change(value, { hour, minute: next })}
      />
    </div>
  );
}
