import { Spin, type SpinProps } from 'antd';
import styles from './loading-spinner.module.scss';

export type LoadingSpinnerProps = SpinProps;

/** Figma Spinner ring: #EAEAF1 track / #1876FF arc (4042:25824), 48×48. */
export function SpinnerIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={[styles.svg, styles.size, className].filter(Boolean).join(' ')} aria-hidden="true">
      <circle cx="24" cy="24" r="22" fill="none" stroke="#EAEAF1" strokeWidth="4" />
      <circle
        cx="24"
        cy="24"
        r="22"
        fill="none"
        stroke="#1876FF"
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray="36 103"
      />
    </svg>
  );
}

/**
 * App-wide default indicator for every antd `<Spin>` (table / list `loading`, modal bodies), set on the
 * ConfigProvider so all data loading shows the same 48×48 spinner.
 */
export const DEFAULT_SPIN_INDICATOR = <SpinnerIcon />;

/** Loading spinner matching Figma Spinner (48px #EAEAF1 track / #1876FF arc) (4042:25824). */
export default function LoadingSpinner({ className, ...props }: LoadingSpinnerProps) {
  return <Spin {...props} indicator={<SpinnerIcon />} className={className} />;
}
