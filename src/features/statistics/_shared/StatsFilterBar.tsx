import { useTranslation } from 'react-i18next';
import { FileExcelOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import ActionButton from '@/components/common/actions/ActionButton';
import { useNotify } from '@/hooks/use-notify';
import type { PeriodFilter, QuickRangePreset, ViewByMode } from './statistics.types';
import { QUICK_RANGE_OPTIONS, getPresetRange, isRangeOverFiveYears } from './statistics-utils';
import StatsPeriodPicker from './StatsPeriodPicker';
import styles from './statistics.module.scss';

const VIEW_BY_MODES: readonly ViewByMode[] = ['institution', 'province', 'district'];

interface StatsFilterBarProps {
  draft: PeriodFilter;
  appliedEndDate: string;
  /** Earliest date with data returned by backend (`period.dataStartDt`). */
  dataStartDate?: string | null;
  /** Earliest end date accepted by backend (`period.minToDt`). */
  minEndDate?: string | null;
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
  dataStartDate,
  minEndDate,
  onDraftChange,
  onSearch,
  onDownloadExcel,
  viewBy,
  onViewByChange,
}: StatsFilterBarProps) {
  const { t } = useTranslation();
  const { toast } = useNotify();

  const handlePresetClick = (preset: QuickRangePreset) => {
    // Not clamped here: the period is shared and each screen has its own first day with data.
    onDraftChange(getPresetRange(preset));
  };

  const handleManualRangeChange = (startDate: string, endDate: string) => {
    onDraftChange({ startDate, endDate, preset: null });
  };

  const handleSearchClick = () => {
    if (isRangeOverFiveYears(draft.startDate, draft.endDate)) {
      toast.warning(t('statistics.maxRangeWarning'));
      return;
    }
    onSearch();
  };

  const formattedAsOfDate = dayjs(appliedEndDate).isValid()
    ? dayjs(appliedEndDate).format('DD-MM-YYYY')
    : appliedEndDate;

  return (
    <section className={styles.filterCard} aria-label={t('statistics.period')}>
      <div className={styles.filterMainRow}>
        <div className={styles.filterLeft}>
          <span className={styles.filterLabel}>{t('statistics.period')}</span>
          <StatsPeriodPicker
            startDate={draft.startDate}
            endDate={draft.endDate}
            dataStartDate={dataStartDate}
            minEndDate={minEndDate}
            onChange={handleManualRangeChange}
          />

          <div className={styles.presetGroup} role="group" aria-label={t('statistics.period')}>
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
                {
                  t(`statistics.presets.${opt.key}` as never, {
                    defaultValue: opt.label,
                  }) as unknown as string
                }
              </button>
            ))}
          </div>

          {viewBy && onViewByChange && (
            <>
              <span className={styles.filterLabel}>{t('statistics.viewBy')}</span>
              <div
                className={styles.radioGroup}
                role="radiogroup"
                aria-label={t('statistics.viewBy')}
              >
                {VIEW_BY_MODES.map((mode) => (
                  <label key={mode} className={styles.radioOption}>
                    <input
                      type="radio"
                      name="stats-view-by"
                      value={mode}
                      checked={viewBy === mode}
                      onChange={() => onViewByChange(mode)}
                    />
                    <span>
                      {t(`statistics.viewByOptions.${mode}` as never) as unknown as string}
                    </span>
                  </label>
                ))}
              </div>
            </>
          )}

          <ActionButton action="search" onClick={handleSearchClick}>
            {t('statistics.search')}
          </ActionButton>
        </div>

        <div className={styles.filterRight}>
          <span className={styles.asOfText}>
            {t('statistics.asOf', { date: formattedAsOfDate })}
          </span>
          <button type="button" className={styles.excelBtn} onClick={onDownloadExcel}>
            <FileExcelOutlined className={styles.excelIcon} />
            <span>{t('statistics.downloadExcel')}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
