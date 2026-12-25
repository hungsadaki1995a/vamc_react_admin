import { FileExcelOutlined } from '@ant-design/icons';
import ActionButton from '@/components/common/actions/ActionButton';
import { useNotify } from '@/hooks/use-notify';
import type { PeriodFilter, QuickRangePreset, ViewByMode } from './statistics.types';
import {
  QUICK_RANGE_OPTIONS,
  formatAsOfTimestamp,
  getPresetRange,
  isRangeOverFiveYears,
} from './statistics-utils';
import StatsPeriodPicker from './StatsPeriodPicker';
import styles from './statistics.module.scss';

const VIEW_BY_OPTIONS: { value: ViewByMode; label: string }[] = [
  { value: 'institution', label: 'By Credit Institution' },
  { value: 'province', label: 'By Province / City' },
  { value: 'district', label: 'By District' },
];

interface StatsFilterBarProps {
  draft: PeriodFilter;
  appliedEndDate: string;
  onDraftChange: (next: PeriodFilter) => void;
  onSearch: () => void;
  onDownloadExcel: () => void;
  /** Optional View By radio group (Platform Usage Status — VPA08050001). */
  viewBy?: ViewByMode;
  onViewByChange?: (next: ViewByMode) => void;
}

/** Shared filter bar for all 5 Statistics screens (Period, Quick Select, Search, As of, Excel). */
export default function StatsFilterBar({
  draft,
  appliedEndDate,
  onDraftChange,
  onSearch,
  onDownloadExcel,
  viewBy,
  onViewByChange,
}: StatsFilterBarProps) {
  const { toast } = useNotify();

  const handlePresetClick = (preset: QuickRangePreset) => {
    onDraftChange(getPresetRange(preset));
  };

  const handleManualRangeChange = (startDate: string, endDate: string) => {
    onDraftChange({ startDate, endDate, preset: null });
  };

  const handleSearchClick = () => {
    if (isRangeOverFiveYears(draft.startDate, draft.endDate)) {
      toast.warning('The search period can be up to 5 years.');
      return;
    }
    onSearch();
  };

  return (
    <section className={styles.filterCard} aria-label="Statistics search filter">
      <div className={styles.filterMainRow}>
        <div className={styles.filterLeft}>
          <span className={styles.filterLabel}>Period</span>
          <StatsPeriodPicker
            startDate={draft.startDate}
            endDate={draft.endDate}
            onChange={handleManualRangeChange}
          />

          <div className={styles.presetGroup} role="group" aria-label="Quick period presets">
            {QUICK_RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                className={[
                  styles.presetBtn,
                  draft.preset === opt.key ? styles.presetBtnActive : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => handlePresetClick(opt.key)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {viewBy && onViewByChange && (
            <>
              <span className={styles.filterLabel}>View By</span>
              <div className={styles.radioGroup} role="radiogroup" aria-label="View By">
                {VIEW_BY_OPTIONS.map((opt) => (
                  <label key={opt.value} className={styles.radioOption}>
                    <input
                      type="radio"
                      name="stats-view-by"
                      value={opt.value}
                      checked={viewBy === opt.value}
                      onChange={() => onViewByChange(opt.value)}
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </>
          )}

          <ActionButton action="search" onClick={handleSearchClick}>
            Search
          </ActionButton>
        </div>

        <div className={styles.filterRight}>
          <span className={styles.asOfText}>{formatAsOfTimestamp(appliedEndDate)}</span>
          <button type="button" className={styles.excelBtn} onClick={onDownloadExcel}>
            <FileExcelOutlined className={styles.excelIcon} />
            <span>Download Excel</span>
          </button>
        </div>
      </div>
    </section>
  );
}
