export type QuickRangePreset = '7d' | '1m' | '6m' | '1y';

export type ChartGranularity = 'daily' | 'monthly' | 'yearly';

export type ViewByMode = 'institution' | 'province' | 'district';

export interface PeriodFilter {
  /** ISO date YYYY-MM-DD */
  startDate: string;
  /** ISO date YYYY-MM-DD */
  endDate: string;
  preset: QuickRangePreset | null;
}

export interface StackedBarPoint {
  axisLabel: string;
  tooltipPeriod: string;
  individual: number;
  foreigner: number;
  organization: number;
}

export interface DualLinePoint {
  axisLabel: string;
  tooltipPeriod: string;
  primary: number;
  secondary: number;
}

export interface HorizontalBarItem {
  label: string;
  value: number;
  /** Optional split value for the orange Unapproved segment on the last row. */
  splitValue?: number;
  /** Custom formatted right-side label (e.g. "42 / 2,388"). */
  displayLabel?: string;
}

export interface ValueBarGroup {
  groupTitle: string;
  items: HorizontalBarItem[];
}

export interface Top10UsageRow {
  name: string;
  nplCount: number;
  outstandingPrincipalVnd: number;
  collateralCount: number;
  appraisedCollateralValueVnd: number;
}

export interface StatsTableColumn<T> {
  key: string;
  title: string;
  align?: 'left' | 'right' | 'center';
  width?: string;
  render: (row: T) => string;
}

export interface ExcelSheetData {
  name: string;
  headers: string[];
  rows: (string | number)[][];
}
