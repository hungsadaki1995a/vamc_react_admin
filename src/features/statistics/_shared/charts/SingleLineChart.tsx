import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { ChartData, ChartOptions, Plugin } from 'chart.js';
import { Line } from 'react-chartjs-2';
import type { StackedBarPoint } from '../statistics.types';
import { formatNumber } from '../statistics-utils';
import { DARK_TOOLTIP_BASE, STATS_COLORS, verticalCrosshairPlugin } from './chart-setup';
import styles from '../statistics.module.scss';

interface SingleLineChartProps {
  title: string;
  points: StackedBarPoint[];
}

/**
 * Single blue line chart for System Statistics Daily & Yearly period cases
 * (Figma node 5029-71682: last-point blue dot + value label on right, 2 horizontal dashed gridlines).
 */
export default function SingleLineChart({ title, points }: SingleLineChartProps) {
  const { t } = useTranslation();
  const totals = useMemo(
    () => points.map((p) => p.individual + p.foreigner + p.organization),
    [points],
  );
  const lastIdx = points.length - 1;

  const data = useMemo<ChartData<'line'>>(
    () => ({
      labels: points.map((p) => p.axisLabel),
      datasets: [
        {
          label: t('statistics.legends.total'),
          data: totals,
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
      ],
    }),
    [points, totals, lastIdx, t],
  );

  const lineDecorationsPlugin = useMemo<Plugin<'line'>>(
    () => ({
      id: 'statsSingleLineDecorations',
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
        const ds = chart.data.datasets[0];
        const meta = chart.getDatasetMeta(0);
        const lastPoint = meta.data[meta.data.length - 1];
        const rawVal = ds?.data[ds.data.length - 1];
        if (!lastPoint || typeof rawVal !== 'number') return;

        ctx.save();
        ctx.font = '600 11px Pretendard, sans-serif';
        ctx.fillStyle = STATS_COLORS.valueText;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(formatNumber(rawVal), lastPoint.x + 8, lastPoint.y);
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
          suggestedMax: Math.max(...totals, 1) * 1.35,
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
            label: (ctx) =>
              ` ${t('statistics.legends.total')}: ${formatNumber(Number(ctx.raw ?? 0))}`,
          },
        },
      },
    }),
    [points, totals, t],
  );

  return (
    <section className={styles.card}>
      <div className={styles.cardHeader}>
        <h2 className={styles.cardTitle}>{title}</h2>
      </div>
      <div className={styles.chartCanvasBox}>
        <Line
          data={data}
          options={options}
          plugins={[verticalCrosshairPlugin, lineDecorationsPlugin]}
        />
      </div>
    </section>
  );
}
