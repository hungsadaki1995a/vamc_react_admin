import { AppRangePicker } from '@/components/inputs/AppDatePicker';
import type { AppRangeValue } from '@/components/inputs/AppDatePicker';
import AppSelect from '@/components/inputs/AppSelect';
import { SysFilterItem } from '@/components/common/sys-ui/SysListUi';
import { SYS_DATE_FORMAT } from '@/config/sys-constants';
import { NOTICE_STATUS_OPTIONS } from './auction-constants';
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
  return (
    <>
      <SysFilterItem label="Notice Period" span={2}>
        <AppRangePicker
          className={styles.rangePicker}
          format={SYS_DATE_FORMAT}
          value={value.period}
          onChange={(period: AppRangeValue) => onChange({ period })}
        />
      </SysFilterItem>
      <SysFilterItem label="Notice Status">
        <AppSelect
          value={value.noticeStatus}
          options={NOTICE_STATUS_OPTIONS}
          onChange={(v) => onChange({ noticeStatus: String(v ?? '') })}
        />
      </SysFilterItem>
    </>
  );
}
