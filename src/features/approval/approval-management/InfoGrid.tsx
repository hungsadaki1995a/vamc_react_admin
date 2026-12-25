import { Fragment } from 'react';
import type { ReactNode } from 'react';
import styles from './approval-popup.module.scss';

export interface InfoCell {
  label: ReactNode;
  value?: ReactNode;
  /** A row of its own; otherwise two label / value pairs share a row. */
  full?: boolean;
}

/** Bordered label / value table of the approval popup; empty values show `-`. */
export default function InfoGrid({ cells }: { cells: InfoCell[] }) {
  return (
    <div className={styles.grid}>
      {cells.map((cell, index) => (
        <Fragment key={index}>
          <div className={styles.label}>{cell.label}</div>
          <div className={styles.value} data-full={cell.full || undefined}>
            {cell.value === undefined || cell.value === null || cell.value === ''
              ? '-'
              : cell.value}
          </div>
        </Fragment>
      ))}
    </div>
  );
}
