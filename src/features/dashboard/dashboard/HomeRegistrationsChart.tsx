import { useMemo, useState, type CSSProperties } from 'react';
import type { ChartData, ChartOptions, Plugin } from 'chart.js';
import { Bar } from 'react-chartjs-2';
import type {
  DashboardAggregationState,
  MonthlyRegistrationPoint,
} from '@/api/dashboard/dashboard-api';
import '@/features/statistics/_shared/charts/chart-setup';
import { formatDashboardCount } from './dashboard-utils';
import styles from './dashboard.module.scss';

interface HomeRegistrationsChartProps {
  points: MonthlyRegistrationPoint[];
  aggregationState: DashboardAggregationState;
  showMenuLink: boolean;
  onOpenSystemStatistics: () => void;
}

interface TooltipState {
  visible: boolean;
  left: number;
  top: number;
  point: MonthlyRegistrationPoint | null;
}

const CHART_COLORS = {
  individual: '#3b6fd8',
  foreigner: '#16a34a',
  organization: '#ea580c',
  axisText: '#8b95a1',
  valueText: '#5f6a7d',
  axisBorder: '#d3d9e3',
} as const;

/** Block 3 & 4: Monthly User Registrations stacked bar chart — Last 6 Months (VPA01000001). */
export default function HomeRegistrationsChart({
  points,
  aggregationState,
  showMenuLink,
  onOpenSystemStatistics,
}: HomeRegistrationsChartProps) {
  const [tooltip, setTooltip] = useState<TooltipState>({
    visible: false,
    left: 0,
    top: 0,
    point: null,
  });

  const data = useMemo<ChartData<'bar'>>(
    () => ({
      labels: points.map((p) => p.monthLabel),
      datasets: [
        {
          label: 'Individual',
          data: points.map((p) => p.individual),
          backgroundColor: CHART_COLORS.individual,
          borderRadius: 0,
          barThickness: 24,
        },
        {
          label: 'Foreigner',
          data: points.map((p) => p.foreigner),
          backgroundColor: CHART_COLORS.foreigner,
          borderRadius: 0,
          barThickness: 24,
        },
        {
          label: 'Organization',
          data: points.map((p) => p.organization),
          backgroundColor: CHART_COLORS.organization,
          borderRadius: { topLeft: 2, topRight: 2 },
          barThickness: 24,
        },
      ],
    }),
    [points],
  );

  const totalLabelsPlugin = useMemo<Plugin<'bar'>>(
    () => ({
      id: 'homeStackedTotals',
      afterDatasetsDraw(chart) {
        const { ctx } = chart;
        const lastDsIndex = chart.data.datasets.length - 1;
        const meta = chart.getDatasetMeta(lastDsIndex);
        if (!meta?.data?.length) return;

        ctx.save();
        ctx.font = '500 11px Pretendard, sans-serif';
        ctx.fillStyle = CHART_COLORS.valueText;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';

        meta.data.forEach((bar, idx) => {
          const total = chart.data.datasets.reduce((sum, ds) => sum + Number(ds.data[idx] ?? 0), 0);
          ctx.fillText(formatDashboardCount(total), bar.x, bar.y - 5);
        });
        ctx.restore();
      },
    }),
    [],
  );

  const options = useMemo<ChartOptions<'bar'>>(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      layout: { padding: { top: 22, right: 12, left: 12 } },
      interaction: { mode: 'index', intersect: false },
      scales: {
        x: {
          stacked: true,
          grid: { display: false },
          border: { color: CHART_COLORS.axisBorder },
          ticks: {
            color: CHART_COLORS.axisText,
            font: { size: 11 },
          },
        },
        y: {
          stacked: true,
          display: false,
          beginAtZero: true,
        },
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          enabled: false,
          external: ({ chart, tooltip: model }) => {
            if (model.opacity === 0 || !model.dataPoints?.length) {
              setTooltip((prev) => (prev.visible ? { ...prev, visible: false } : prev));
              return;
            }
            const idx = model.dataPoints[0].dataIndex;
            const pt = points[idx] ?? null;
            const tooltipWidth = 156;
            const rawLeft = model.caretX + 12;
            const clampedLeft =
              rawLeft + tooltipWidth > chart.width
                ? Math.max(8, model.caretX - tooltipWidth - 12)
                : rawLeft;
            const clampedTop = Math.max(6, Math.min(model.caretY - 36, chart.height - 110));

            setTooltip({
              visible: true,
              left: clampedLeft,
              top: clampedTop,
              point: pt,
            });
          },
        },
      },
    }),
    [points],
  );

  const isEmpty = aggregationState === 'before_aggregation' || points.length === 0;
  const tooltipTotal = tooltip.point
    ? tooltip.point.individual + tooltip.point.foreigner + tooltip.point.organization
    : 0;

  return (
    <section className={styles.card}>
      <div className={styles.cardHeader}>
        <div className={styles.cardHeaderLeft}>
          <h2 className={styles.cardTitle}>Monthly User Registrations</h2>
          <span className={styles.cardSubtitle}>Last 6 Months</span>
          {!isEmpty && (
            <div className={styles.inlineLegend}>
              <span className={styles.legendItem}>
                <span className={`${styles.legendSwatch} ${styles.swatchBlue}`} />
                Individual
              </span>
              <span className={styles.legendItem}>
                <span className={`${styles.legendSwatch} ${styles.swatchGreen}`} />
                Foreigner
              </span>
              <span className={styles.legendItem}>
                <span className={`${styles.legendSwatch} ${styles.swatchOrange}`} />
                Organization
              </span>
            </div>
          )}
        </div>
        {showMenuLink && (
          <button type="button" className={styles.menuLink} onClick={onOpenSystemStatistics}>
            System Statistics ›
          </button>
        )}
      </div>

      {isEmpty ? (
        <div className={styles.emptyChart}>No aggregated statistics.</div>
      ) : (
        <div className={styles.chartCanvasBox}>
          <Bar data={data} options={options} plugins={[totalLabelsPlugin]} />
          {tooltip.visible && tooltip.point && (
            <div
              className={styles.customTooltip}
              style={
                {
                  '--tooltip-left': `${tooltip.left}px`,
                  '--tooltip-top': `${tooltip.top}px`,
                } as CSSProperties
              }
              role="status"
            >
              <div className={styles.tooltipTitle}>{tooltip.point.tooltipMonth}</div>
              <div className={styles.tooltipRow}>
                <span className={styles.tooltipLabel}>
                  <span className={`${styles.legendSwatch} ${styles.swatchBlue}`} />
                  Individual
                </span>
                <span className={styles.tooltipValue}>
                  {formatDashboardCount(tooltip.point.individual)}
                </span>
              </div>
              <div className={styles.tooltipRow}>
                <span className={styles.tooltipLabel}>
                  <span className={`${styles.legendSwatch} ${styles.swatchGreen}`} />
                  Foreigner
                </span>
                <span className={styles.tooltipValue}>
                  {formatDashboardCount(tooltip.point.foreigner)}
                </span>
              </div>
              <div className={styles.tooltipRow}>
                <span className={styles.tooltipLabel}>
                  <span className={`${styles.legendSwatch} ${styles.swatchOrange}`} />
                  Organization
                </span>
                <span className={styles.tooltipValue}>
                  {formatDashboardCount(tooltip.point.organization)}
                </span>
              </div>
              <div className={styles.tooltipTotalRow}>
                <span>Total</span>
                <span>{formatDashboardCount(tooltipTotal)}</span>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
