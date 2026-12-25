import { useMemo } from 'react';
import type { ChartData, ChartOptions, Plugin } from 'chart.js';
import { Line } from 'react-chartjs-2';
import type { DualLinePoint } from '../statistics.types';
import { formatNumber } from '../statistics-utils';
import { DARK_TOOLTIP_BASE, STATS_COLORS, verticalCrosshairPlugin } from './chart-setup';
import styles from '../statistics.module.scss';

interface DualLineChartProps {
  title: string;
  subtitle?: string;
  primaryLabel: string;
  secondaryLabel: string;
  unitSuffix?: string;
  points: DualLinePoint[];
}

/** Dual-series line chart with vertical dashed hover crosshair and last-point labels (Screens 2, 3, 4). */
export default function DualLineChart({
  title,
  subtitle,
  primaryLabel,
  secondaryLabel,
  unitSuffix = '',
  points,
}: DualLineChartProps) {
  const lastIdx = points.length - 1;

  const data = useMemo<ChartData<'line'>>(
    () => ({
      labels: points.map((p) => p.axisLabel),
      datasets: [
        {
          label: primaryLabel,
          data: points.map((p) => p.primary),
          borderColor: STATS_COLORS.blue,
          backgroundColor: STATS_COLORS.blue,
          borderWidth: 2,
          tension: 0,
          pointRadius: points.map((_, idx) => (idx === lastIdx ? 4 : 0)),
          pointHoverRadius: 5,
          pointBackgroundColor: STATS_COLORS.blue,
          pointBorderColor: '#ffffff',
          pointBorderWidth: 1.5,
        },
        {
          label: secondaryLabel,
          data: points.map((p) => p.secondary),
          borderColor: STATS_COLORS.green,
          backgroundColor: STATS_COLORS.green,
          borderWidth: 2,
          tension: 0,
          pointRadius: points.map((_, idx) => (idx === lastIdx ? 4 : 0)),
          pointHoverRadius: 5,
          pointBackgroundColor: STATS_COLORS.green,
          pointBorderColor: '#ffffff',
          pointBorderWidth: 1.5,
        },
      ],
    }),
    [points, primaryLabel, secondaryLabel, lastIdx],
  );

  const lastValuePlugin = useMemo<Plugin<'line'>>(
    () => ({
      id: 'statsLineLastValues',
      beforeDatasetsDraw(chart) {
        const { ctx, chartArea } = chart;
        if (!chartArea) return;
        const midY = chartArea.top + (chartArea.bottom - chartArea.top) * 0.5;
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = '#e5e7eb';
        ctx.lineWidth = 1;
        for (const y of [chartArea.top, midY]) {
          ctx.beginPath();
          ctx.moveTo(chartArea.left, y);
          ctx.lineTo(chartArea.right, y);
          ctx.stroke();
        }
        ctx.restore();
      },
      afterDatasetsDraw(chart) {
        const { ctx } = chart;
        ctx.save();
        ctx.font = '600 11px Pretendard, sans-serif';
        ctx.fillStyle = STATS_COLORS.valueText;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';

        chart.data.datasets.forEach((ds, dsIdx) => {
          const meta = chart.getDatasetMeta(dsIdx);
          const lastPoint = meta.data[meta.data.length - 1];
          const rawVal = ds.data[ds.data.length - 1];
          if (!lastPoint || typeof rawVal !== 'number') return;

          ctx.fillText(formatNumber(rawVal), lastPoint.x + 8, lastPoint.y);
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
      layout: { padding: { top: 18, right: 44, left: 12 } },
      interaction: { mode: 'index', intersect: false },
      scales: {
        x: {
          grid: { display: false },
          border: { color: '#e5e7eb' },
          ticks: {
            color: STATS_COLORS.axisText,
            font: { size: 11 },
            autoSkip: false,
            callback(_val, idx) {
              const label = points[idx]?.axisLabel ?? '';
              if (points.length >= 25) {
                const dayNum = Number(label);
                if (idx === 0 || idx === points.length - 1 || dayNum % 5 === 0) {
                  return label;
                }
                return '';
              }
              return label;
            },
          },
        },
        y: {
          display: false,
          beginAtZero: true,
          suggestedMax: Math.max(...points.map((p) => Math.max(p.primary, p.secondary)), 1) * 1.35,
        },
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          ...DARK_TOOLTIP_BASE,
          callbacks: {
            title: (items) => {
              const idx = items[0]?.dataIndex ?? 0;
              return points[idx]?.tooltipPeriod ?? '';
            },
            label: (ctx) => {
              const formatted = formatNumber(Number(ctx.raw ?? 0));
              const suffix = unitSuffix ? ` ${unitSuffix}` : '';
              return ` ${ctx.dataset.label}: ${formatted}${suffix}`;
            },
          },
        },
      },
    }),
    [points, unitSuffix],
  );

  return (
    <section className={styles.card}>
      <div className={styles.cardHeader}>
        <h2 className={styles.cardTitle}>{title}</h2>
        {subtitle && <span className={styles.cardSubtitle}>{subtitle}</span>}
      </div>
      <div className={styles.chartCanvasBoxTall}>
        <Line data={data} options={options} plugins={[verticalCrosshairPlugin, lastValuePlugin]} />
      </div>
      <div className={styles.legendRow}>
        <span className={styles.legendItem}>
          <span className={`${styles.legendSwatch} ${styles.swatchBlue}`} />
          {primaryLabel}
        </span>
        <span className={styles.legendItem}>
          <span className={`${styles.legendSwatch} ${styles.swatchGreen}`} />
          {secondaryLabel}
        </span>
      </div>
    </section>
  );
}
