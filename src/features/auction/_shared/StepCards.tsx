import type { CSSProperties, ReactNode } from 'react';
import { StepCircle } from '@/features/trade/_shared/ApplicationFields';
import type { Phase } from '@/features/trade/_shared/ApplicationFields';
import form from '@/features/trade/_shared/application-form.module.scss';
import parts from '@/features/trade/_shared/application-parts.module.scss';
import styles from './auction.module.scss';

export interface StepCard {
  title: string;
  phase: Phase;
  /** Tasks of the step with their state. */
  items: { label: string; value?: ReactNode }[];
  /** The step has no block to show yet. */
  disabled?: boolean;
}

/** "Step Cards" of the detail popups; with `onSelect` a click opens the block of that step. */
export function StepCards({
  steps,
  onSelect,
}: {
  steps: StepCard[];
  onSelect?: (index: number) => void;
}) {
  return (
    <ol
      className={`${form.stepper} ${styles.steps}`}
      style={{ '--step-count': steps.length } as CSSProperties}
    >
      {steps.map((step, index) => (
        <li key={step.title} data-phase={step.phase}>
          <button
            type="button"
            className={parts.stepButton}
            disabled={!onSelect || step.disabled}
            aria-current={step.phase === 'current' ? 'step' : undefined}
            onClick={() => onSelect?.(index)}
          >
            <span className={form.stepHead}>
              <StepCircle phase={step.phase} number={index + 1} />
              <strong>{step.title}</strong>
            </span>
            <span className={styles.stepItems}>
              {step.items.map((item) => (
                <span key={item.label} className={styles.stepItem}>
                  <span>{item.label}</span>
                  {item.value}
                </span>
              ))}
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}
