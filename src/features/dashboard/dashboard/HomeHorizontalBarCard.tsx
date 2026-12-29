import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { ChartData, ChartOptions, Plugin } from 'chart.js';
import { Bar } from 'react-chartjs-2';
import type { DashboardAggregationState, HorizontalRankItem } from '@/api/dashboard/dashboard-api';
import { DARK_TOOLTIP_BASE } from '@/features/statistics/_shared/charts/chart-setup';
import { formatDashboardCount } from './dashboard-utils';
import styles from './dashboard.module.scss';

interface HomeHorizontalBarCardProps {
  title: string;
  subtitle: string;
  menuLinkLabel: string;
  items: HorizontalRankItem[];
  aggregationState: DashboardAggregationState;
  showMenuLink: boolean;
  onOpenMenu: () => void;
}

const CHART_COLORS = {
  bar: '#3b6fd8',
  labelText: '#5f6a7d',
  valueText: '#1c2433',
} as const;

/** Blocks 7 & 8: Horizontal bar chart card (NPL Info Count by Item / Top 5 Credit Institutions). */
export default function HomeHorizontalBarCard({
  title,
  subtitle,
  menuLinkLabel,
  items,
  aggregationState,
  showMenuLink,
  onOpenMenu,
}: HomeHorizontalBarCardProps) {
  const { t } = useTranslation();
  const maxVal = useMemo(() => Math.max(...items.map((i) => i.count), 1), [items]);

  const data = useMemo<ChartData<'bar'>>(
    () => ({
      labels: items.map((i) => i.label),
      datasets: [
        {
          label: t('dashboard.count'),
          data: items.map((i) => i.count),
          backgroundColor: CHART_COLORS.bar,
          borderRadius: { topRight: 3, bottomRight: 3 },
          barThickness: 16,
        },
      ],
    }),
    [items, t],
  );

  const rightLabelPlugin = useMemo<Plugin<'bar'>>(
    () => ({
      id: 'homeHorizontalRightLabels',
      afterDatasetsDraw(chart) {
        const { ctx } = chart;
        const meta = chart.getDatasetMeta(0);
        if (!meta?.data?.length) return;

        ctx.save();
        ctx.font = '700 11px Pretendard, sans-serif';
        ctx.fillStyle = CHART_COLORS.valueText;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';

        meta.data.forEach((bar, idx) => {
          const val = Number(chart.data.datasets[0]?.data[idx] ?? 0);
          ctx.fillText(formatDashboardCount(val), bar.x + 8, bar.y);
        });
        ctx.restore();
      },
    }),
    [],
  );

  const options = useMemo<ChartOptions<'bar'>>(
    () => ({
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      layout: { padding: { top: 4, right: 48, left: 0, bottom: 4 } },
      interaction: { mode: 'index', intersect: false },
      scales: {
        x: {
          display: false,
          beginAtZero: true,
          suggestedMax: maxVal * 1.16,
        },
        y: {
          grid: { display: false },
          border: { display: false },
          ticks: {
            color: CHART_COLORS.labelText,
            font: { size: 12 },
            autoSkip: false,
          },
        },
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          ...DARK_TOOLTIP_BASE,
          callbacks: {
            label: (ctx) => ` ${formatDashboardCount(Number(ctx.raw ?? 0))}`,
          },
        },
      },
    }),
    [maxVal],
  );

  const isEmpty = aggregationState === 'before_aggregation' || items.length === 0;

  return (
    <section className={styles.card}>
      <div className={styles.cardHeader}>
        <div className={styles.cardHeaderLeft}>
          <h2 className={styles.cardTitle}>{title}</h2>
          <span className={styles.cardSubtitle}>{subtitle}</span>
        </div>
        {showMenuLink && (
          <button type="button" className={styles.menuLink} onClick={onOpenMenu}>
            {menuLinkLabel} ›
          </button>
        )}
      </div>

      {isEmpty ? (
        <div className={styles.emptyChart}>{t('dashboard.noAggregatedStats')}</div>
      ) : (
        <div className={styles.chartCanvasBox}>
          <Bar data={data} options={options} plugins={[rightLabelPlugin]} />
        </div>
      )}
    </section>
  );
}
