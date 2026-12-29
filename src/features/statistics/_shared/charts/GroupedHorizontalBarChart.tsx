import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { ChartData, ChartOptions, Plugin } from 'chart.js';
import { Bar } from 'react-chartjs-2';
import type { Top10UsageRow } from '../statistics.types';
import { formatNumber } from '../statistics-utils';
import { DARK_TOOLTIP_BASE, STATS_COLORS } from './chart-setup';
import styles from '../statistics.module.scss';

interface GroupedHorizontalBarChartProps {
  title: string;
  rows: Top10UsageRow[];
}

/** Grouped 2-bar horizontal chart for Platform Usage Status Top 10 (VPA08050001). */
export default function GroupedHorizontalBarChart({ title, rows }: GroupedHorizontalBarChartProps) {
  const { t } = useTranslation();
  const maxVal = useMemo(
    () => Math.max(...rows.flatMap((r) => [r.nplCount, r.collateralCount]), 1),
    [rows],
  );

  const data = useMemo<ChartData<'bar'>>(
    () => ({
      labels: rows.map((r) => r.name),
      datasets: [
        {
          label: t('statistics.legends.npl'),
          data: rows.map((r) => r.nplCount),
          backgroundColor: STATS_COLORS.blue,
          borderRadius: 3,
          borderSkipped: false,
          categoryPercentage: 0.64,
          barPercentage: 0.78,
        },
        {
          label: t('statistics.legends.collateral'),
          data: rows.map((r) => r.collateralCount),
          backgroundColor: STATS_COLORS.orange,
          borderRadius: 3,
          borderSkipped: false,
          categoryPercentage: 0.64,
          barPercentage: 0.78,
        },
      ],
    }),
    [rows, t],
  );

  const tipLabelsPlugin = useMemo<Plugin<'bar'>>(
    () => ({
      id: 'statsGroupedHorizontalTips',
      afterDatasetsDraw(chart) {
        const { ctx } = chart;
        ctx.save();
        ctx.font = '500 11px Pretendard, sans-serif';
        ctx.fillStyle = STATS_COLORS.valueText;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';

        chart.data.datasets.forEach((ds, dsIdx) => {
          const meta = chart.getDatasetMeta(dsIdx);
          meta.data.forEach((bar, idx) => {
            const rawVal = ds.data[idx];
            if (typeof rawVal !== 'number') return;
            ctx.fillText(formatNumber(rawVal), bar.x + 6, bar.y);
          });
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
      layout: { padding: { right: 56, left: 4 } },
      interaction: { mode: 'index', intersect: false },
      scales: {
        x: {
          display: false,
          beginAtZero: true,
          suggestedMax: maxVal * 1.14,
        },
        y: {
          grid: { display: false },
          border: { display: false },
          ticks: {
            color: STATS_COLORS.valueText,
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
            label: (ctx) => ` ${ctx.dataset.label}: ${formatNumber(Number(ctx.raw ?? 0))}`,
          },
        },
      },
    }),
    [maxVal],
  );

  return (
    <section className={styles.card}>
      <div className={styles.cardHeader}>
        <h2 className={styles.cardTitle}>{title}</h2>
      </div>
      <div className={styles.chartCanvasBoxTop10}>
        <Bar data={data} options={options} plugins={[tipLabelsPlugin]} />
      </div>
      <div className={styles.legendRow}>
        <span className={styles.legendItem}>
          <span className={`${styles.legendSwatch} ${styles.swatchBlue}`} />
          {t('statistics.columns.nplCount')}
        </span>
        <span className={styles.legendItem}>
          <span className={`${styles.legendSwatch} ${styles.swatchOrange}`} />
          {t('statistics.columns.collateralCount')}
        </span>
      </div>
    </section>
  );
}
