const dashboardCountFormatter = new Intl.NumberFormat('vi-VN', {
  maximumFractionDigits: 0,
});

/** Formats integer counts with Vietnamese dot separators per VPA01000001 (e.g. 1.284, 9.420). */
export function formatDashboardCount(value: number): string {
  return dashboardCountFormatter.format(Math.round(value));
}
