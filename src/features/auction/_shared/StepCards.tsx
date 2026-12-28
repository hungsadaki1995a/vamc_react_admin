import type { ReactNode } from 'react';
import styles from './auction.module.scss';

export interface StepCard {
  title: string;
  /** Tasks of the step with their state. */
  items: { label: string; value: ReactNode }[];
}

/** "Step Cards" of the detail popups; with `onToggle` a click expands or collapses the block of that step. */
export function StepCards({
  steps,
  expanded,
  onToggle,
}: {
  steps: StepCard[];
  /** Indexes of the expanded blocks. */
  expanded?: number[];
  onToggle?: (index: number) => void;
}) {
  return (
    <div className={styles.steps}>
      {steps.map((step, index) => (
        <button
          key={step.title}
          type="button"
          className={styles.step}
          aria-expanded={onToggle ? expanded?.includes(index) : undefined}
          disabled={!onToggle}
          onClick={() => onToggle?.(index)}
        >
          <span className={styles.stepTitle}>
            {index + 1}. {step.title}
          </span>
          {step.items.map((item) => (
            <span key={item.label} className={styles.stepItem}>
              <span>{item.label}</span>
              {item.value}
            </span>
          ))}
        </button>
      ))}
    </div>
  );
}
