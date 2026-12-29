import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ChartData, ChartOptions, Plugin } from 'chart.js';
import { Bar } from 'react-chartjs-2';
import type { StackedBarPoint } from '../statistics.types';
import { formatNumber } from '../statistics-utils';
import { STATS_COLORS } from './chart-setup';
import styles from '../statistics.module.scss';

interface StackedBarChartProps {
  title: string;
  points: StackedBarPoint[];
}

interface TooltipState {
  visible: boolean;
  left: number;
  top: number;
  point: StackedBarPoint | null;
}

/** Stacked vertical bar chart for System Statistics Monthly view (VPA08010001). */
export default function StackedBarChart({ title, points }: StackedBarChartProps) {
  const { t } = useTranslation();
  const [tooltip, setTooltip] = useState<TooltipState>({
    visible: false,
    left: 0,
    top: 0,
    point: null,
  });

  const data = useMemo<ChartData<'bar'>>(
    () => ({
      labels: points.map((p) => p.axisLabel),
      datasets: [
        {
          label: t('statistics.legends.individual'),
          data: points.map((p) => p.individual),
          backgroundColor: STATS_COLORS.blue,
          borderRadius: 0,
          barThickness: points.length > 20 ? 12 : 26,
        },
        {
          label: t('statistics.legends.foreigner'),
          data: points.map((p) => p.foreigner),
          backgroundColor: STATS_COLORS.green,
          borderRadius: 0,
          barThickness: points.length > 20 ? 12 : 26,
        },
        {
          label: t('statistics.legends.organization'),
          data: points.map((p) => p.organization),
          backgroundColor: STATS_COLORS.orange,
          borderRadius: 0,
          barThickness: points.length > 20 ? 12 : 26,
        },
      ],
    }),
    [points, t],
  );

  const totalLabelsPlugin = useMemo<Plugin<'bar'>>(
    () => ({
      id: 'statsStackedTotals',
      afterDatasetsDraw(chart) {
        const { ctx } = chart;
        const lastDsIndex = chart.data.datasets.length - 1;
        const meta = chart.getDatasetMeta(lastDsIndex);
        if (!meta?.data?.length) return;

        const isDailyCompact = meta.data.length >= 25;

        ctx.save();
        ctx.font = '600 11px Pretendard, sans-serif';
        ctx.fillStyle = STATS_COLORS.valueText;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';

        meta.data.forEach((bar, idx) => {
          if (isDailyCompact && idx !== meta.data.length - 1) return;
          const total = chart.data.datasets.reduce((sum, ds) => sum + Number(ds.data[idx] ?? 0), 0);
          ctx.fillText(formatNumber(total), bar.x, bar.y - 6);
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
      layout: { padding: { top: 24, right: 12, left: 12 } },
      interaction: { mode: 'index', intersect: false },
      scales: {
        x: {
          stacked: true,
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
            const tooltipWidth = 152;
            const rawLeft = model.caretX + 14;
            const clampedLeft =
              rawLeft + tooltipWidth > chart.width
                ? Math.max(8, model.caretX - tooltipWidth - 14)
                : rawLeft;
            const clampedTop = Math.max(8, Math.min(model.caretY - 40, chart.height - 115));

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

  const tooltipTotal = tooltip.point
    ? tooltip.point.individual + tooltip.point.foreigner + tooltip.point.organization
    : 0;

  return (
    <section className={styles.card}>
      <div className={styles.cardHeader}>
        <h2 className={styles.cardTitle}>{title}</h2>
      </div>
      <div className={styles.chartCanvasBox}>
        <Bar data={data} options={options} plugins={[totalLabelsPlugin]} />
        {tooltip.visible && tooltip.point && (
          <div
            className={styles.customTooltip}
            style={{ left: tooltip.left, top: tooltip.top }}
            role="status"
          >
            <div className={styles.tooltipTitle}>{tooltip.point.tooltipPeriod}</div>
            <div className={styles.tooltipRow}>
              <span className={styles.tooltipLabel}>
                <span className={`${styles.legendSwatch} ${styles.swatchBlue}`} />
                {t('statistics.legends.individual')}
              </span>
              <span className={styles.tooltipValue}>{formatNumber(tooltip.point.individual)}</span>
            </div>
            <div className={styles.tooltipRow}>
              <span className={styles.tooltipLabel}>
                <span className={`${styles.legendSwatch} ${styles.swatchGreen}`} />
                {t('statistics.legends.foreigner')}
              </span>
              <span className={styles.tooltipValue}>{formatNumber(tooltip.point.foreigner)}</span>
            </div>
            <div className={styles.tooltipRow}>
              <span className={styles.tooltipLabel}>
                <span className={`${styles.legendSwatch} ${styles.swatchOrange}`} />
                {t('statistics.legends.organization')}
              </span>
              <span className={styles.tooltipValue}>
                {formatNumber(tooltip.point.organization)}
              </span>
            </div>
            <div className={styles.tooltipTotalRow}>
              <span>{t('statistics.legends.total')}</span>
              <span>{formatNumber(tooltipTotal)}</span>
            </div>
          </div>
        )}
      </div>
      <div className={styles.legendRow}>
        <span className={styles.legendItem}>
          <span className={`${styles.legendSwatch} ${styles.swatchBlue}`} />
          {t('statistics.legends.individual')}
        </span>
        <span className={styles.legendItem}>
          <span className={`${styles.legendSwatch} ${styles.swatchGreen}`} />
          {t('statistics.legends.foreigner')}
        </span>
        <span className={styles.legendItem}>
          <span className={`${styles.legendSwatch} ${styles.swatchOrange}`} />
          {t('statistics.legends.organization')}
        </span>
      </div>
    </section>
  );
}
