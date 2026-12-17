import styles from './selected-info.module.scss';

// Right panel of the LOT and Mapping screens: gray bar with the record selected on the left.

export interface SelectedInfoItem {
  label: string;
  value?: string;
  /** Takes the free width of the bar. */
  grow?: boolean;
}

export default function SelectedInfo({ items }: { items: SelectedInfoItem[] }) {
  return (
    <dl className={styles.info}>
      {items.map(({ label, value, grow }) => (
        <div key={label} className={grow ? styles.grow : undefined}>
          <dt>{label}</dt>
          <dd title={value}>{value || '-'}</dd>
        </div>
      ))}
    </dl>
  );
}
