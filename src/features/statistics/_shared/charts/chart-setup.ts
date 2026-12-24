import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
  type Plugin,
} from 'chart.js';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Tooltip,
  Legend,
);

export const STATS_COLORS = {
  blue: '#4a90f2',
  green: '#66c78e',
  orange: '#ff9f43',
  grid: '#eef1f5',
  axisText: '#6b7280',
  valueText: '#4b5563',
  tooltipBg: '#181d27',
} as const;

export const DARK_TOOLTIP_BASE = {
  backgroundColor: STATS_COLORS.tooltipBg,
  titleColor: '#ffffff',
  bodyColor: '#ffffff',
  footerColor: '#ffffff',
  borderColor: 'rgba(255, 255, 255, 0.08)',
  borderWidth: 1,
  cornerRadius: 6,
  padding: 10,
  caretSize: 0,
  displayColors: true,
  boxWidth: 8,
  boxHeight: 8,
  boxPadding: 5,
  titleMarginBottom: 6,
  bodySpacing: 4,
  animation: { duration: 0 },
} as const;

/** Draws a vertical dashed crosshair line on hover for line charts. */
export const verticalCrosshairPlugin: Plugin<'line'> = {
  id: 'statsVerticalCrosshair',
  afterDatasetsDraw(chart) {
    const active = chart.tooltip?.getActiveElements();
    if (!active || active.length === 0) return;

    const { ctx, chartArea } = chart;
    const x = active[0].element.x;

    ctx.save();
    ctx.beginPath();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = '#9aa5b8';
    ctx.lineWidth = 1;
    ctx.moveTo(x, chartArea.top);
    ctx.lineTo(x, chartArea.bottom);
    ctx.stroke();
    ctx.restore();
  },
};
