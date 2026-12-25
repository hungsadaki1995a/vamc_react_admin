import type { StatsTableColumn } from './statistics.types';
import styles from './statistics.module.scss';

interface StatsTableProps<T> {
  title: string;
  columns: StatsTableColumn<T>[];
  rows: T[];
  rowKey: (row: T, index: number) => string;
}

/** Flat read-only summary table matching Figma Statistics screens (no paging, sorting, or totals row). */
export default function StatsTable<T>({ title, columns, rows, rowKey }: StatsTableProps<T>) {
  return (
    <section className={styles.card}>
      <div className={styles.cardHeader}>
        <h2 className={styles.cardTitle}>{title}</h2>
      </div>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              {columns.map((col) => (
                <th key={col.key} className={styles.th}>
                  {col.title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, idx) => (
              <tr key={rowKey(row, idx)}>
                {columns.map((col) => {
                  const alignClass =
                    col.align === 'right'
                      ? styles.alignRight
                      : col.align === 'center'
                        ? styles.alignCenter
                        : styles.alignLeft;
                  return (
                    <td key={col.key} className={`${styles.td} ${alignClass}`}>
                      {col.render(row)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
