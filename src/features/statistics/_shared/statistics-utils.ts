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
  if (start.isBefore(minDate)) {
    start = minDate;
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

export function formatDisplayDate(isoDate: string): string {
  const parsed = dayjs(isoDate);
  return parsed.isValid() ? parsed.format('DD-MM-YYYY') : '';
}

export function formatAsOfTimestamp(isoEndDate: string): string {
  return `As of : ${formatDisplayDate(isoEndDate)} 24:00`;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(Math.round(value));
}

export function formatPercent(value: number): string {
  return `${value.toFixed(1)} %`;
}

export function buildTimeBuckets(
  startDate: string,
  endDate: string,
  granularity: ChartGranularity,
): { axisLabel: string; tooltipPeriod: string }[] {
  const start = dayjs(startDate);
  const end = dayjs(endDate);
  const buckets: { axisLabel: string; tooltipPeriod: string }[] = [];

  if (granularity === 'daily') {
    let cur = start;
    while (!cur.isAfter(end)) {
      buckets.push({
        axisLabel: cur.format('DD'),
        tooltipPeriod: cur.format('DD-MM-YYYY'),
      });
      cur = cur.add(1, 'day');
    }
    return buckets;
  }

  if (granularity === 'monthly') {
    const diffDays = end.diff(start, 'day') + 1;
    let cur = start.startOf('month');
    const lastMonth = end.startOf('month');

    // A 1-year range starting mid-month (e.g. 25-12-2025 ~ 24-12-2026) would otherwise emit 13 months
    // with duplicate start/end month labels ("12 ... 12"). Anchor to 12 distinct months instead.
    if (diffDays <= 366 && lastMonth.diff(cur, 'month') >= 12) {
      cur = lastMonth.subtract(11, 'month');
    }

    while (!cur.isAfter(lastMonth)) {
      buckets.push({
        axisLabel: cur.format('MM'),
        tooltipPeriod: cur.format('MM-YYYY'),
      });
      cur = cur.add(1, 'month');
    }
    return buckets;
  }

  let curYear = start.year();
  const endYear = end.year();
  while (curYear <= endYear) {
    buckets.push({
      axisLabel: String(curYear),
      tooltipPeriod: String(curYear),
    });
    curYear += 1;
  }
  return buckets;
}
