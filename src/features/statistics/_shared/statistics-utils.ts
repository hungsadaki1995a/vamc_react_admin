import dayjs, { type Dayjs } from 'dayjs';
import type { ChartGranularity, PeriodFilter, QuickRangePreset } from './statistics.types';

/** Earliest selectable date in Statistics screens (data start boundary). */
export const DATA_START_DATE = '2020-01-01';

export const MAX_RANGE_YEARS = 5;

export const QUICK_RANGE_OPTIONS: { key: QuickRangePreset; label: string }[] = [
  { key: '7d', label: 'Last 7 Days' },
  { key: '1m', label: '1 Month' },
  { key: '6m', label: '6 Months' },
  { key: '1y', label: '1 Year' },
];

export function getYesterday(): Dayjs {
  return dayjs().subtract(1, 'day').startOf('day');
}

export function getPresetRange(preset: QuickRangePreset): PeriodFilter {
  const end = getYesterday();
  let start: Dayjs;

  switch (preset) {
    case '7d':
      start = end.subtract(6, 'day');
      break;
    case '1m':
      start = end.subtract(1, 'month').add(1, 'day');
      break;
    case '6m':
      start = end.subtract(6, 'month').add(1, 'day');
      break;
    case '1y':
      start = end.subtract(1, 'year').add(1, 'day');
      break;
  }

  const minDate = dayjs(DATA_START_DATE);
  if (minDate.isValid() && start.isBefore(minDate)) {
    start = minDate;
  }
  if (start.isAfter(end)) {
    start = end;
  }

  return {
    startDate: start.format('YYYY-MM-DD'),
    endDate: end.format('YYYY-MM-DD'),
    preset,
  };
}

export function getDefaultPeriodFilter(): PeriodFilter {
  return getPresetRange('6m');
}

/** Returns true if endDate exceeds startDate + 5 years. */
export function isRangeOverFiveYears(startDate: string, endDate: string): boolean {
  const start = dayjs(startDate);
  const end = dayjs(endDate);
  if (!start.isValid() || !end.isValid()) return false;
  return end.isAfter(start.add(MAX_RANGE_YEARS, 'year'));
}

/**
 * Automatic granularity rule (Figma VPA08010001–VPA08040001):
 * - <= 1 month (<= 31 days): daily
 * - <= 2 years (<= 731 days): monthly
 * - > 2 years: yearly
 */
export function resolveGranularity(startDate: string, endDate: string): ChartGranularity {
  const start = dayjs(startDate);
  const end = dayjs(endDate);
  const diffDays = end.diff(start, 'day') + 1;

  if (diffDays <= 31) return 'daily';
  if (diffDays <= 731) return 'monthly';
  return 'yearly';
}

export function granularityPrefix(granularity: ChartGranularity): string {
  if (granularity === 'daily') return 'Daily';
  if (granularity === 'monthly') return 'Monthly';
  return 'Yearly';
}

/** Maps API `period.chartUnit` (`DAY` | `MONTH` | `YEAR`) to local ChartGranularity. */
export function chartUnitToGranularity(
  chartUnit: string | null | undefined,
  fallback: ChartGranularity,
): ChartGranularity {
  if (chartUnit === 'DAY') return 'daily';
  if (chartUnit === 'MONTH') return 'monthly';
  if (chartUnit === 'YEAR') return 'yearly';
  return fallback;
}

/** Formats an API series period string (`yyyy-MM-dd`, `yyyy-MM`, or `yyyy`) for axis and tooltip. */
export function formatSeriesPeriod(
  period: string,
  granularity: ChartGranularity,
): { axisLabel: string; tooltipPeriod: string } {
  const parts = period.split('-');
  if (granularity === 'daily' && parts.length === 3) {
    return { axisLabel: parts[2], tooltipPeriod: `${parts[2]}-${parts[1]}-${parts[0]}` };
  }
  if (granularity === 'monthly' && parts.length >= 2) {
    return { axisLabel: parts[1], tooltipPeriod: `${parts[1]}-${parts[0]}` };
  }
  return { axisLabel: parts[0] || period, tooltipPeriod: parts[0] || period };
}

export function formatDisplayDate(isoDate: string): string {
  const parsed = dayjs(isoDate);
  return parsed.isValid() ? parsed.format('DD-MM-YYYY') : '';
}

export function formatAsOfTimestamp(isoEndDate: string): string {
  return `As of : ${formatDisplayDate(isoEndDate)} 24:00`;
}

const NUMBER_FORMAT = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });
const PERCENT_FORMAT = new Intl.NumberFormat('vi-VN', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/** Vietnamese separators in both languages, as on Admin Home (e.g. 1.102). */
export function formatNumber(value: number): string {
  return NUMBER_FORMAT.format(Math.round(value));
}

/** e.g. 25,0 % */
export function formatPercent(value: number): string {
  return `${PERCENT_FORMAT.format(value)} %`;
}

/** Splits a long chart label at spaces into lines of about `maxChars` characters. */
export function wrapLabel(label: string, maxChars: number): string[] {
  const lines: string[] = [];
  for (const word of label.split(' ')) {
    const last = lines.at(-1);
    if (last !== undefined && last.length + 1 + word.length <= maxChars) {
      lines[lines.length - 1] = `${last} ${word}`;
    } else {
      lines.push(word);
    }
  }
  return lines;
}
