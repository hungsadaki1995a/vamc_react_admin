import { useState, type ReactNode } from 'react';
import { HomeOutlined, RightOutlined } from '@ant-design/icons';
import type { TradeApplicationSearch } from '@/api/trade/trade-api';
import ActionButton from '@/components/common/actions/ActionButton';
import { AppRangePicker, type AppRangeValue } from '@/components/inputs/AppDatePicker';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import styles from '@/features/member/member-list/member-list.module.scss';
import { allApplications, channels, consultingTypes, labels } from './filters';
import layout from './header.module.scss';

const all = { value: '', label: 'All' };
const options = (items: Record<string, string>) => [
  all,
  ...Object.entries(items).map(([value, label]) => ({ value, label })),
];
const statusOptions = [
  all,
  ...Object.entries(labels).map(([value, [label]]) => ({ value, label })),
];

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.filterField}>
      <span className={styles.filterLabel}>{label}</span>
      <div className={styles.filterControl}>{children}</div>
    </div>
  );
}

interface Props {
  total: number;
  onSearch: (search: TradeApplicationSearch) => void;
  onNew?: () => void;
  exporting: boolean;
  onExport: () => void;
}

export default function ConsultingHeader({ total, onSearch, onNew, exporting, onExport }: Props) {
  const [period, setPeriod] = useState<AppRangeValue>(null);
  const [status, setStatus] = useState('');
  const [type, setType] = useState<keyof typeof consultingTypes | ''>('');
  const [channel, setChannel] = useState<keyof typeof channels | ''>('');
  const [member, setMember] = useState('');
  const [receiver, setReceiver] = useState('');
  const [keyword, setKeyword] = useState('');
  const search = () =>
    onSearch({
      aplyFromDt: period?.[0]?.format('YYYY-MM-DD'),
      aplyToDt: period?.[1]?.format('YYYY-MM-DD'),
      displayStatuses: [status || 'ALL'],
      cnsltTyCds: type ? [type] : undefined,
      mbrNo: member.trim() || undefined,
      rcptEmpNm: receiver.trim() || undefined,
      keyword: keyword.trim() || undefined,
      aplyPathCd: channel || undefined,
    });
  const reset = () => {
    setPeriod(null);
    setStatus('');
    setType('');
    setMember('');
    setReceiver('');
    setKeyword('');
    setChannel('');
    onSearch(allApplications);
  };
  const title = 'Consulting Application Management';
  return (
    <>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>{title}</h1>
        <div className={styles.breadcrumb}>
          <HomeOutlined className={styles.breadcrumbHomeIcon} />
          <RightOutlined className={styles.breadcrumbSeparator} />
          <span>Transaction Management</span>
          <RightOutlined className={styles.breadcrumbSeparator} />
          <span>Application Management</span>
          <RightOutlined className={styles.breadcrumbSeparator} />
          <span className={styles.breadcrumbActive}>{title}</span>
        </div>
      </div>
      <div className={styles.filterCard}>
        <div className={styles.filterTable}>
          <div className={layout.grid}>
            <Field label="Application Period">
              <AppRangePicker
                className={styles.dateRangeGroup}
                format="DD-MM-YYYY"
                placeholder={['DD-MM-YYYY', 'DD-MM-YYYY']}
                value={period}
                onChange={setPeriod}
              />
            </Field>
            <Field label="Application Status">
              <AppSelect<string>
                aria-label="Application Status"
                value={status}
                onChange={setStatus}
                options={statusOptions}
              />
            </Field>
            <Field label="Consulting Type">
              <AppSelect<typeof type>
                aria-label="Consulting Type"
                value={type}
                onChange={setType}
                options={options(consultingTypes)}
              />
            </Field>
            <Field label="Member Code">
              <TextInput
                aria-label="Member Code"
                value={member}
                onChange={(e) => setMember(e.target.value)}
                onPressEnter={search}
                allowClear
              />
            </Field>
            <Field label="Receiver">
              <TextInput
                aria-label="Receiver"
                value={receiver}
                onChange={(e) => setReceiver(e.target.value)}
                onPressEnter={search}
                allowClear
              />
            </Field>
            <Field label="Keyword">
              <TextInput
                aria-label="Keyword"
                placeholder="Applicant / Application No. / NPL Code"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                onPressEnter={search}
                allowClear
              />
            </Field>
            <Field label="Application Channel">
              <AppSelect<typeof channel>
                aria-label="Application Channel"
                value={channel}
                onChange={setChannel}
                options={options(channels)}
              />
            </Field>
          </div>
        </div>
        <div className={styles.filterActionRow}>
          <div className={styles.filterActionButtons}>
            <ActionButton action="reset" onClick={reset}>
              Reset
            </ActionButton>
            <ActionButton action="search" onClick={search}>
              Search
            </ActionButton>
          </div>
        </div>
      </div>
      <div className={styles.resultsToolbar}>
        <div className={styles.resultsSummary}>
          <span className={styles.resultsTitle}>Results</span>
          <span className={styles.resultsDivider} />
          <span className={styles.resultsCount}>
            Total <span className={styles.resultsCountNum}>{total}</span>
          </span>
        </div>
        <div className={styles.resultsActions}>
          <ActionButton
            action="excelDownload"
            disabled={!total}
            loading={exporting}
            onClick={onExport}
          >
            Download Excel
          </ActionButton>
          {onNew && (
            <>
              <span className={styles.toolbarActionDivider} />
              <ActionButton intent="secondary" appearance="filled" onClick={onNew}>
                New
              </ActionButton>
            </>
          )}
        </div>
      </div>
    </>
  );
}
