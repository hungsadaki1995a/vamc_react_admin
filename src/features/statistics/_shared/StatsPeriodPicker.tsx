import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import dayjs, { type Dayjs } from 'dayjs';
import { Popover } from 'antd';
import { CalendarOutlined, LeftOutlined, RightOutlined } from '@ant-design/icons';
import { DATA_START_DATE, formatDisplayDate, getYesterday } from './statistics-utils';
import styles from './statistics.module.scss';

const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;

interface StatsPeriodPickerProps {
  startDate: string;
  endDate: string;
  /** Earliest date with data returned by backend (`period.dataStartDt`). */
  dataStartDate?: string | null;
  /** Earliest end date accepted by backend (`period.minToDt`); without it only the data start limits the end. */
  minEndDate?: string | null;
  onChange: (startDate: string, endDate: string) => void;
}

interface MonthGridProps {
  previousLabel: string;
  nextLabel: string;
  month: Dayjs;
  selectedDate: Dayjs;
  minDate: Dayjs;
  maxDate: Dayjs;
  /** False when the whole month is outside the period the server accepts. */
  canSelectMonth: boolean;
  onMonthChange: (next: Dayjs) => void;
  onSelectDay: (day: Dayjs) => void;
  onSelectWholeMonth: (month: Dayjs) => void;
}

function buildMonthCells(month: Dayjs): Dayjs[] {
  const firstOfMonth = month.startOf('month');
  const startOffset = firstOfMonth.day();
  const gridStart = firstOfMonth.subtract(startOffset, 'day');
  return Array.from({ length: 42 }, (_, idx) => gridStart.add(idx, 'day'));
}

function MonthGrid({
  previousLabel,
  nextLabel,
  month,
  selectedDate,
  minDate,
  maxDate,
  canSelectMonth,
  onMonthChange,
  onSelectDay,
  onSelectWholeMonth,
}: MonthGridProps) {
  const { t } = useTranslation();
  const cells = useMemo(() => buildMonthCells(month), [month]);

  return (
    <div className={styles.calendarPane}>
      <div className={styles.calendarHeader}>
        <button
          type="button"
          className={styles.calendarNavBtn}
          aria-label={previousLabel}
          onClick={() => onMonthChange(month.subtract(1, 'month'))}
        >
          <LeftOutlined />
        </button>
        <button
          type="button"
          className={styles.calendarMonthBtn}
          title={t('statistics.calendar.selectMonth')}
          disabled={!canSelectMonth}
          onClick={() => onSelectWholeMonth(month)}
        >
          {month.format('MM-YYYY')}
        </button>
        <button
          type="button"
          className={styles.calendarNavBtn}
          aria-label={nextLabel}
          onClick={() => onMonthChange(month.add(1, 'month'))}
        >
          <RightOutlined />
        </button>
      </div>

      <div className={styles.calendarWeekdays}>
        {WEEKDAYS.map((day, idx) => (
          <span key={day} className={idx === 0 ? styles.weekdaySun : undefined}>
            {t(`statistics.calendar.weekdays.${day}`)}
          </span>
        ))}
      </div>

      <div className={styles.calendarDays}>
        {cells.map((cell) => {
          const isCurrentMonth = cell.month() === month.month();
          const isDisabled = cell.isAfter(maxDate, 'day') || cell.isBefore(minDate, 'day');
          const isSelected = isCurrentMonth && cell.isSame(selectedDate, 'day');

          const className = [
            styles.calendarDayBtn,
            !isCurrentMonth ? styles.calendarDayOutside : '',
            isSelected ? styles.calendarDaySelected : '',
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <button
              key={cell.format('YYYY-MM-DD')}
              type="button"
              disabled={isDisabled}
              className={className}
              onClick={() => onSelectDay(cell)}
            >
              {cell.date()}
            </button>
          );
        })}
      </div>

      <div className={styles.calendarFooter}>
        <button
          type="button"
          className={styles.todayBtn}
          onClick={() => onMonthChange(dayjs().startOf('month'))}
        >
          {t('statistics.calendar.today')}
        </button>
      </div>
    </div>
  );
}

/**
 * Dual-calendar Period picker matching Figma VPA08010001–VPA08050001:
 * - Disables dates after yesterday and before data start date.
 * - Clicking MM-YYYY selects the 1st..last day of that month (capped at yesterday for current month).
 * - Each calendar includes a [Today] button jumping to the current month.
 */
export default function StatsPeriodPicker({
  startDate,
  endDate,
  dataStartDate,
  minEndDate,
  onChange,
}: StatsPeriodPickerProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [startMonth, setStartMonth] = useState<Dayjs>(() => dayjs(startDate).startOf('month'));
  const [endMonth, setEndMonth] = useState<Dayjs>(() => dayjs(endDate).startOf('month'));

  const minDate = useMemo(() => {
    const parsed = dataStartDate ? dayjs(dataStartDate) : null;
    return parsed?.isValid() ? parsed : dayjs(DATA_START_DATE);
  }, [dataStartDate]);
  const minEndDay = useMemo(() => {
    const parsed = minEndDate ? dayjs(minEndDate) : null;
    return parsed?.isValid() && parsed.isAfter(minDate, 'day') ? parsed : minDate;
  }, [minEndDate, minDate]);
  const maxDate = useMemo(() => getYesterday(), []);
  const startDay = useMemo(() => dayjs(startDate), [startDate]);
  const endDay = useMemo(() => dayjs(endDate), [endDate]);

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      setStartMonth(dayjs(startDate).startOf('month'));
      setEndMonth(dayjs(endDate).startOf('month'));
    }
    setOpen(nextOpen);
  };

  const canSelectMonth = (month: Dayjs) =>
    !month.startOf('month').isAfter(maxDate, 'day') &&
    !month.endOf('month').isBefore(minEndDay, 'day');

  const handleSelectStart = (day: Dayjs) => {
    const nextStart = day.format('YYYY-MM-DD');
    let nextEnd = day.isAfter(endDay, 'day') ? day : endDay;
    if (nextEnd.isBefore(minEndDay, 'day')) nextEnd = minEndDay;
    onChange(nextStart, nextEnd.format('YYYY-MM-DD'));
  };

  const handleSelectEnd = (day: Dayjs) => {
    const nextEnd = day.format('YYYY-MM-DD');
    const nextStart = day.isBefore(startDay, 'day') ? nextEnd : startDate;
    onChange(nextStart, nextEnd);
  };

  const handleSelectWholeMonth = (month: Dayjs) => {
    if (!canSelectMonth(month)) return;
    let first = month.startOf('month');
    if (first.isBefore(minDate, 'day')) first = minDate;

    let last = month.endOf('month').startOf('day');
    if (last.isAfter(maxDate, 'day')) last = maxDate;

    onChange(first.format('YYYY-MM-DD'), last.format('YYYY-MM-DD'));
    setStartMonth(first.startOf('month'));
    setEndMonth(last.startOf('month'));
    setOpen(false);
  };

  const content = (
    <div className={styles.calendarPopover}>
      <MonthGrid
        previousLabel={t('statistics.calendar.previousStartMonth')}
        nextLabel={t('statistics.calendar.nextStartMonth')}
        month={startMonth}
        canSelectMonth={canSelectMonth(startMonth)}
        selectedDate={startDay}
        minDate={minDate}
        maxDate={maxDate}
        onMonthChange={setStartMonth}
        onSelectDay={handleSelectStart}
        onSelectWholeMonth={handleSelectWholeMonth}
      />
      <MonthGrid
        previousLabel={t('statistics.calendar.previousEndMonth')}
        nextLabel={t('statistics.calendar.nextEndMonth')}
        month={endMonth}
        canSelectMonth={canSelectMonth(endMonth)}
        selectedDate={endDay}
        minDate={minEndDay}
        maxDate={maxDate}
        onMonthChange={setEndMonth}
        onSelectDay={handleSelectEnd}
        onSelectWholeMonth={handleSelectWholeMonth}
      />
    </div>
  );

  const boxClass = [styles.dateInputBox, open ? styles.dateInputBoxOpen : '']
    .filter(Boolean)
    .join(' ');

  return (
    <Popover
      open={open}
      onOpenChange={handleOpenChange}
      trigger="click"
      placement="bottomLeft"
      content={content}
    >
      <div className={styles.periodTrigger}>
        <button type="button" className={boxClass}>
          <span>{formatDisplayDate(startDate)}</span>
          <CalendarOutlined className={styles.dateIcon} />
        </button>
        <span className={styles.dateSeparator}>~</span>
        <button type="button" className={boxClass}>
          <span>{formatDisplayDate(endDate)}</span>
          <CalendarOutlined className={styles.dateIcon} />
        </button>
      </div>
    </Popover>
  );
}
