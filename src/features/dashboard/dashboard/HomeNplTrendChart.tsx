import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { ChartData, ChartOptions, Plugin } from 'chart.js';
import { Line } from 'react-chartjs-2';
import type {
  DashboardAggregationState,
  MonthlyNplTrendPoint,
} from '@/api/dashboard/dashboard-api';
import {
  DARK_TOOLTIP_BASE,
  verticalCrosshairPlugin,
} from '@/features/statistics/_shared/charts/chart-setup';
import { formatDashboardCount } from './dashboard-utils';
import styles from './dashboard.module.scss';

interface HomeNplTrendChartProps {
  points: MonthlyNplTrendPoint[];
  aggregationState: DashboardAggregationState;
  showMenuLink: boolean;
  onOpenNplStatistics: () => void;
}

const CHART_COLORS = {
  posted: '#3b6fd8',
  sold: '#ea580c',
  axisText: '#8b95a1',
  valueText: '#1c2433',
  axisBorder: '#d3d9e3',
} as const;

/** Block 5 & 6: Monthly Posted and Sold NPLs dual line chart — Last 6 Months (VPA01000001). */
export default function HomeNplTrendChart({
  points,
  aggregationState,
  showMenuLink,
  onOpenNplStatistics,
}: HomeNplTrendChartProps) {
  const { t } = useTranslation();
  const lastIdx = points.length - 1;

  const data = useMemo<ChartData<'line'>>(
    () => ({
      labels: points.map((p) => p.monthLabel),
      datasets: [
        {
          label: t('dashboard.nplTrend.posted'),
          data: points.map((p) => p.postedNpls),
          borderColor: CHART_COLORS.posted,
          backgroundColor: CHART_COLORS.posted,
          borderWidth: 2,
          tension: 0,
          pointRadius: points.map((_, idx) => (idx === lastIdx ? 3.5 : 0)),
          pointHoverRadius: 5,
          pointBackgroundColor: CHART_COLORS.posted,
          pointBorderColor: '#ffffff',
          pointBorderWidth: 1.5,
        },
        {
          label: t('dashboard.nplTrend.sold'),
          data: points.map((p) => p.soldNpls),
          borderColor: CHART_COLORS.sold,
          backgroundColor: CHART_COLORS.sold,
          borderWidth: 2,
          tension: 0,
          pointRadius: points.map((_, idx) => (idx === lastIdx ? 3.5 : 0)),
          pointHoverRadius: 5,
          pointBackgroundColor: CHART_COLORS.sold,
          pointBorderColor: '#ffffff',
          pointBorderWidth: 1.5,
        },
      ],
    }),
    [points, lastIdx, t],
  );

  const lastValuePlugin = useMemo<Plugin<'line'>>(
    () => ({
      id: 'homeLineLastValues',
      afterDatasetsDraw(chart) {
        const { ctx } = chart;
        ctx.save();
        ctx.font = '700 11px Pretendard, sans-serif';
        ctx.fillStyle = CHART_COLORS.valueText;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';

        chart.data.datasets.forEach((ds, dsIdx) => {
          const meta = chart.getDatasetMeta(dsIdx);
          const lastPoint = meta.data[meta.data.length - 1];
          const rawVal = ds.data[ds.data.length - 1];
          if (!lastPoint || typeof rawVal !== 'number') return;

          ctx.fillText(formatDashboardCount(rawVal), lastPoint.x + 8, lastPoint.y);
        });
        ctx.restore();
      },
    }),
    [],
  );

  const options = useMemo<ChartOptions<'line'>>(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      layout: { padding: { top: 16, right: 36, left: 12 } },
      interaction: { mode: 'index', intersect: false },
      scales: {
        x: {
          grid: { display: false },
          border: { color: CHART_COLORS.axisBorder },
          ticks: {
            color: CHART_COLORS.axisText,
            font: { size: 11 },
          },
        },
        y: {
          display: false,
          beginAtZero: true,
          suggestedMax:
            Math.max(...points.map((p) => Math.max(p.postedNpls, p.soldNpls)), 1) * 1.35,
        },
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          ...DARK_TOOLTIP_BASE,
          callbacks: {
            title: (items) => {
              const idx = items[0]?.dataIndex ?? 0;
              return points[idx]?.tooltipMonth ?? '';
            },
            label: (ctx) => {
              const formatted = formatDashboardCount(Number(ctx.raw ?? 0));
              return ` ${ctx.dataset.label}: ${formatted}`;
            },
          },
        },
      },
    }),
    [points],
  );

  const isEmpty = aggregationState === 'before_aggregation' || points.length === 0;

  return (
    <section className={styles.card}>
      <div className={styles.cardHeader}>
        <div className={styles.cardHeaderLeft}>
          <h2 className={styles.cardTitle}>{t('dashboard.nplTrend.title')}</h2>
          <span className={styles.cardSubtitle}>{t('dashboard.last6Months')}</span>
        </div>
        {showMenuLink && (
          <button type="button" className={styles.menuLink} onClick={onOpenNplStatistics}>
            {t('dashboard.links.nplInfoStats')} ›
          </button>
        )}
      </div>

      {!isEmpty && (
        <div className={styles.subLegendRow}>
          <span className={styles.legendItem}>
            <span className={`${styles.legendSwatch} ${styles.swatchBlue}`} />
            {t('dashboard.nplTrend.posted')}
          </span>
          <span className={styles.legendItem}>
            <span className={`${styles.legendSwatch} ${styles.swatchOrange}`} />
            {t('dashboard.nplTrend.sold')}
          </span>
        </div>
      )}

      {isEmpty ? (
        <div className={styles.emptyChart}>{t('dashboard.noAggregatedStats')}</div>
      ) : (
        <div className={styles.chartCanvasBoxCompact}>
          <Line
            data={data}
            options={options}
            plugins={[verticalCrosshairPlugin, lastValuePlugin]}
          />
        </div>
      )}
    </section>
  );
}
