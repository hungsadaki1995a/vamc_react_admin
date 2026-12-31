import { useTranslation } from 'react-i18next';
import { AppRangePicker } from '@/components/inputs/AppDatePicker';
import type { AppRangeValue } from '@/components/inputs/AppDatePicker';
import AppSelect from '@/components/inputs/AppSelect';
import { SysFilterItem } from '@/components/common/sys-ui/SysListUi';
import { SYS_DATE_FORMAT } from '@/config/sys-constants';
import { noticeStatusOptions } from './auction-constants';
import type { NoticeFilter } from './notice-filter';
import styles from './auction.module.scss';

/** Notice Period and Notice Status conditions of the three auction lists. */
export default function NoticeFilterItems({
  value,
  onChange,
}: {
  value: NoticeFilter;
  onChange: (next: Partial<NoticeFilter>) => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      <SysFilterItem label={t('auction.fields.noticePeriod')}>
        <AppRangePicker
          className={styles.rangePicker}
          format={SYS_DATE_FORMAT}
          value={value.period}
          onChange={(period: AppRangeValue) => onChange({ period })}
        />
      </SysFilterItem>
      <SysFilterItem label={t('auction.fields.noticeStatus')}>
        <AppSelect
          value={value.noticeStatus}
          options={noticeStatusOptions()}
          onChange={(v) => onChange({ noticeStatus: String(v ?? '') })}
        />
      </SysFilterItem>
    </>
  );
}
