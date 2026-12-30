import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { ChartData, ChartOptions, Plugin } from 'chart.js';
import { Bar } from 'react-chartjs-2';
import type { HorizontalBarItem, ValueBarGroup } from '../statistics.types';
import { formatNumber, wrapLabel } from '../statistics-utils';
import { DARK_TOOLTIP_BASE, STATS_COLORS } from './chart-setup';
import styles from '../statistics.module.scss';

/** Longer item names wrap: the axis cuts what does not fit. */
const AXIS_LABEL_MAX_CHARS = 30;

interface HorizontalBarListProps {
  items: HorizontalBarItem[];
  hasSplitLegend?: boolean;
  unitSuffix?: string;
  heightVariant?: 'tall' | 'group' | 'compact';
}

function HorizontalBarCanvas({
  items,
  hasSplitLegend = false,
  unitSuffix = '',
  heightVariant = 'tall',
}: HorizontalBarListProps) {
  const { t } = useTranslation();
  const unapprovedLabel = t('statistics.legends.unapproved');
  const maxVal = useMemo(
    () => Math.max(...items.map((i) => i.value + (i.splitValue ?? 0)), 1),
    [items],
  );

  const data = useMemo<ChartData<'bar'>>(() => {
    const datasets = [];
    if (hasSplitLegend) {
      datasets.push({
        label: unapprovedLabel,
        data: items.map((i) => i.splitValue ?? 0),
        backgroundColor: STATS_COLORS.orange,
        borderRadius: 0,
        barThickness: 14,
      });
    }
    datasets.push({
      label: hasSplitLegend
        ? t('statistics.legends.countApproved')
        : t('statistics.legends.amount'),
      data: items.map((i) => i.value),
      backgroundColor: STATS_COLORS.blue,
      borderRadius: { topRight: 3, bottomRight: 3 },
      barThickness: 14,
    });
    return {
      labels: items.map((i) => i.label),
      datasets,
    };
  }, [items, hasSplitLegend, t, unapprovedLabel]);

  const rightLabelPlugin = useMemo<Plugin<'bar'>>(
    () => ({
      id: 'statsHorizontalRightLabels',
      afterDatasetsDraw(chart) {
        const { ctx } = chart;
        const mainDsIndex = chart.data.datasets.length - 1;
        const meta = chart.getDatasetMeta(mainDsIndex);
        if (!meta?.data?.length) return;

        ctx.save();
        ctx.font = '500 11px Pretendard, sans-serif';
        ctx.fillStyle = STATS_COLORS.valueText;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';

        meta.data.forEach((bar, idx) => {
          const mainVal = Number(chart.data.datasets[mainDsIndex]?.data[idx] ?? 0);
          const splitVal = mainDsIndex > 0 ? Number(chart.data.datasets[0]?.data[idx] ?? 0) : 0;
          const text =
            splitVal > 0
              ? `${formatNumber(splitVal)} / ${formatNumber(mainVal)}`
              : formatNumber(mainVal);
          ctx.fillText(text, bar.x + 8, bar.y);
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
      layout: { padding: { right: 72, left: 4 } },
      interaction: { mode: 'index', intersect: false },
      scales: {
        x: {
          stacked: true,
          display: false,
          beginAtZero: true,
          suggestedMax: maxVal * 1.18,
        },
        y: {
          stacked: true,
          grid: { display: false },
          border: { display: false },
          ticks: {
            color: STATS_COLORS.valueText,
            font: { size: 11 },
            autoSkip: false,
            callback(value) {
              return wrapLabel(this.getLabelForValue(Number(value)), AXIS_LABEL_MAX_CHARS);
            },
          },
        },
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          ...DARK_TOOLTIP_BASE,
          callbacks: {
            label: (ctx) => {
              const val = Number(ctx.raw ?? 0);
              if (val === 0 && ctx.dataset.label === unapprovedLabel) return '';
              const suffix = unitSuffix ? ` ${unitSuffix}` : '';
              return ` ${ctx.dataset.label}: ${formatNumber(val)}${suffix}`;
            },
          },
        },
      },
    }),
    [maxVal, unitSuffix, unapprovedLabel],
  );

  const boxClass =
    heightVariant === 'group'
      ? styles.valueGroupChartBox
      : heightVariant === 'compact'
        ? styles.valueGroupChartBoxCompact
        : styles.chartCanvasBoxTall;

  return (
    <div className={boxClass}>
      <Bar data={data} options={options} plugins={[rightLabelPlugin]} />
    </div>
  );
}

interface HorizontalBarChartProps {
  title: string;
  subtitle?: string;
  items?: HorizontalBarItem[];
  groups?: ValueBarGroup[];
  showApprovalLegend?: boolean;
  unitSuffix?: string;
}

/**
 * Horizontal bar chart supporting both:
 * - Single 11-row list with split Unapproved/Approved last bar (Screens 2 & 3)
 * - Two stacked sections inside one card without combining values (Screen 4 Value Statistics)
 */
export default function HorizontalBarChart({
  title,
  subtitle,
  items,
  groups,
  showApprovalLegend = false,
  unitSuffix = '',
}: HorizontalBarChartProps) {
  const { t } = useTranslation();
  return (
    <section className={styles.card}>
      <div className={styles.cardHeader}>
        <h2 className={styles.cardTitle}>{title}</h2>
        {subtitle && <span className={styles.cardSubtitle}>{subtitle}</span>}
      </div>

      {groups ? (
        <div className={styles.valueGroupsWrap}>
          {groups.map((group, idx) => (
            <div key={group.groupTitle}>
              <h3 className={styles.valueGroupTitle}>{group.groupTitle}</h3>
              <HorizontalBarCanvas
                items={group.items}
                unitSuffix={unitSuffix}
                heightVariant={idx === 0 ? 'group' : 'compact'}
              />
            </div>
          ))}
        </div>
      ) : items ? (
        <HorizontalBarCanvas
          items={items}
          hasSplitLegend={showApprovalLegend}
          unitSuffix={unitSuffix}
        />
      ) : null}

      {showApprovalLegend && (
        <div className={styles.legendRow}>
          <span className={styles.legendItem}>
            <span className={`${styles.legendSwatch} ${styles.swatchBlue}`} />
            {t('statistics.legends.countApproved')}
          </span>
          <span className={styles.legendItem}>
            <span className={`${styles.legendSwatch} ${styles.swatchOrange}`} />
            {t('statistics.legends.unapproved')}
          </span>
        </div>
      )}
    </section>
  );
}
