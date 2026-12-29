import { useMemo, useState } from 'react';
import dayjs, { type Dayjs } from 'dayjs';
import { Popover } from 'antd';
import { CalendarOutlined, LeftOutlined, RightOutlined } from '@ant-design/icons';
import { DATA_START_DATE, formatDisplayDate, getYesterday } from './statistics-utils';
import styles from './statistics.module.scss';

const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

interface StatsPeriodPickerProps {
  startDate: string;
  endDate: string;
  /** Earliest date with data returned by backend (`period.dataStartDt`). */
  dataStartDate?: string | null;
  onChange: (startDate: string, endDate: string) => void;
}

interface MonthGridProps {
  paneLabel: string;
  month: Dayjs;
  selectedDate: Dayjs;
  rangeStart: Dayjs;
  rangeEnd: Dayjs;
  minDate: Dayjs;
  maxDate: Dayjs;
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
  paneLabel,
  month,
  selectedDate,
  minDate,
  maxDate,
  onMonthChange,
  onSelectDay,
  onSelectWholeMonth,
}: Omit<MonthGridProps, 'rangeStart' | 'rangeEnd'>) {
  const cells = useMemo(() => buildMonthCells(month), [month]);

  return (
    <div className={styles.calendarPane}>
      <div className={styles.calendarHeader}>
        <button
          type="button"
          className={styles.calendarNavBtn}
          aria-label={`Previous ${paneLabel} month`}
          onClick={() => onMonthChange(month.subtract(1, 'month'))}
        >
          <LeftOutlined />
        </button>
        <button
          type="button"
          className={styles.calendarMonthBtn}
          title="Click to select the entire month"
          onClick={() => onSelectWholeMonth(month)}
        >
          {month.format('MM-YYYY')}
        </button>
        <button
          type="button"
          className={styles.calendarNavBtn}
          aria-label={`Next ${paneLabel} month`}
          onClick={() => onMonthChange(month.add(1, 'month'))}
        >
          <RightOutlined />
        </button>
      </div>

      <div className={styles.calendarWeekdays}>
        {WEEKDAYS.map((day, idx) => (
          <span key={day} className={idx === 0 ? styles.weekdaySun : undefined}>
            {day}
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
          Today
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
  onChange,
}: StatsPeriodPickerProps) {
  const [open, setOpen] = useState(false);
  const [startMonth, setStartMonth] = useState<Dayjs>(() => dayjs(startDate).startOf('month'));
  const [endMonth, setEndMonth] = useState<Dayjs>(() => dayjs(endDate).startOf('month'));

  const minDate = useMemo(() => {
    const parsed = dataStartDate ? dayjs(dataStartDate) : null;
    return parsed?.isValid() ? parsed : dayjs(DATA_START_DATE);
  }, [dataStartDate]);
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

  const handleSelectStart = (day: Dayjs) => {
    const nextStart = day.format('YYYY-MM-DD');
    const nextEnd = day.isAfter(endDay, 'day') ? nextStart : endDate;
    onChange(nextStart, nextEnd);
  };

  const handleSelectEnd = (day: Dayjs) => {
    const nextEnd = day.format('YYYY-MM-DD');
    const nextStart = day.isBefore(startDay, 'day') ? nextEnd : startDate;
    onChange(nextStart, nextEnd);
  };

  const handleSelectWholeMonth = (month: Dayjs) => {
    let first = month.startOf('month');
    if (first.isBefore(minDate, 'day')) first = minDate;
    if (first.isAfter(maxDate, 'day')) return;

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
        paneLabel="Start Date"
        month={startMonth}
        selectedDate={startDay}
        minDate={minDate}
        maxDate={maxDate}
        onMonthChange={setStartMonth}
        onSelectDay={handleSelectStart}
        onSelectWholeMonth={handleSelectWholeMonth}
      />
      <MonthGrid
        paneLabel="End Date"
        month={endMonth}
        selectedDate={endDay}
        minDate={minDate}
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
