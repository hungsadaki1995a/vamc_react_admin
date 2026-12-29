import { useMemo, useState } from 'react';
import i18n from '@/lib/i18n';
import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import type { Dayjs } from 'dayjs';
import { AppRangePicker } from '@/components/inputs/AppDatePicker';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import type { Fee, FeeCategory, FeeSearch, YesNo } from '@/api/system/fee-api';
import {
  DateTimeText,
  SysButton,
  SysExcelButton,
  SysFilterItem,
  SysFilterPanel,
  SysPage,
  SysPager,
  SysSearchActions,
  SysSectionHeader,
  SysTable,
  SysTitleBar,
  UseBadge,
} from '@/components/common/sys-ui/SysListUi';
import {
  ALL,
  API_DATE_DMY,
  SYS_DATE_FORMAT,
  SYS_PAGE_SIZE,
  getUseYnFilterOptions,
} from '@/config/sys-constants';
import { usePagedList } from '@/hooks/use-paged-list';
import {
  getFeeMethodLabels,
  feeCategoryLabel,
  feeValueText,
  formatFeeNumber,
} from './fee-constants';
import FeeModal from './FeeModal';
import FeeScheduleModal from './FeeScheduleModal';
import { useDownloadFeeExcel, useFeeTypeOptions, useFees } from './use-fees';
import styles from './fee-management.module.scss';

// Fee Management - List (VPA09010301). Saved items apply to the user Fee Guide immediately.

interface FeeFilter {
  useYn: YesNo | '';
  category: FeeCategory | '';
  period: [Dayjs | null, Dayjs | null] | null;
  keyword: string;
}

const INITIAL_FILTER: FeeFilter = { useYn: ALL, category: ALL, period: null, keyword: '' };

function toSearch(filter: FeeFilter): FeeSearch {
  return {
    useYn: filter.useYn,
    category: filter.category,
    fromDate: filter.period?.[0]?.format(API_DATE_DMY),
    toDate: filter.period?.[1]?.format(API_DATE_DMY),
    keyword: filter.keyword.trim(),
  };
}

// Column order of the v0.8 frame: Fee Code, Use, Type, Order, Item Name, Fee Item Content, Method, Currency, Fee, Minimum Amount, Registered Date.
const getColumns = (): TableColumnsType<Fee> => [
  {
    title: i18n.t('system.feeCode'),
    dataIndex: 'feeId',
    sorter: true,
    align: 'center',
    width: 130,
  },
  {
    title: i18n.t('system.use'),
    dataIndex: 'useYn',
    sorter: true,
    align: 'center',
    width: 92,
    render: (v: YesNo) => <UseBadge value={v} />,
  },
  {
    title: i18n.t('system.type'),
    dataIndex: 'category',
    sorter: true,
    width: 150,
    ellipsis: true,
    render: (_: string, row) => feeCategoryLabel(row),
  },
  { title: i18n.t('common.order'), dataIndex: 'order', sorter: true, align: 'center', width: 76 },
  { title: i18n.t('system.itemName'), dataIndex: 'name', sorter: true, width: 180, ellipsis: true },
  // Takes the remaining width (fixed layout) and is ellipsized, as in the frame.
  {
    title: i18n.t('system.feeItemContent'),
    dataIndex: 'description',
    sorter: true,
    ellipsis: true,
    render: (v?: string) => v || '-',
  },
  {
    title: i18n.t('system.method'),
    dataIndex: 'method',
    sorter: true,
    width: 90,
    render: (v: Fee['method'], row) => getFeeMethodLabels()[v] ?? row.methodNm ?? v,
  },
  { title: i18n.t('system.currency'), dataIndex: 'currency', sorter: true, width: 96 },
  {
    title: i18n.t('system.fee'),
    key: 'fee',
    sorter: true,
    align: 'right',
    width: 110,
    render: (_: unknown, row) => <span className={styles.numberCell}>{feeValueText(row)}</span>,
  },
  {
    title: i18n.t('system.minimumAmount'),
    dataIndex: 'minAmount',
    sorter: true,
    align: 'right',
    width: 140,
    render: (v?: number) => <span className={styles.numberCell}>{formatFeeNumber(v)}</span>,
  },
  {
    title: i18n.t('common.registeredDate'),
    dataIndex: 'crtDt',
    sorter: true,
    align: 'center',
    width: 150,
    render: (v?: string) => <DateTimeText value={v} />,
  },
];

/** Popup state: closed, register (null) or edit (fee id). */
type ModalState = { feeId: string | null } | null;

export default function FeeManagement() {
  const { t } = useTranslation();
  const { canWrite } = useMenuPermission();
  const list = usePagedList<FeeFilter>(INITIAL_FILTER);
  const search = toSearch(list.applied);
  const { data, isFetching, refetch } = useFees(search, list.pageQuery);
  const excel = useDownloadFeeExcel();
  const [modal, setModal] = useState<ModalState>(null);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const total = data?.totalElements ?? 0;
  const typeOptions = useFeeTypeOptions();
  const typeFilterOptions = useMemo(
    () => [{ value: ALL, label: t('common.all') }, ...typeOptions],
    [typeOptions, t],
  );

  return (
    <SysPage>
      <SysTitleBar
        title={t('system.feeManagement')}
        breadcrumb={[
          t('system.systemOperationManagement'),
          t('system.nplPlatformManagement'),
          t('system.feeManagement'),
        ]}
      />
      <SysFilterPanel className={styles.filterPanel}>
        <SysFilterItem label={t('system.use')}>
          <AppSelect
            value={list.draft.useYn}
            options={getUseYnFilterOptions()}
            onChange={(useYn) => list.setDraft({ useYn: String(useYn ?? '') as YesNo | '' })}
          />
        </SysFilterItem>
        <SysFilterItem label={t('system.type')}>
          <AppSelect
            value={list.draft.category}
            options={typeFilterOptions}
            onChange={(category) =>
              list.setDraft({ category: String(category ?? '') as FeeCategory | '' })
            }
          />
        </SysFilterItem>
        <SysFilterItem label={t('system.registrationPeriod')} span={2}>
          <AppRangePicker
            className={styles.rangePicker}
            value={list.draft.period}
            format={SYS_DATE_FORMAT}
            placeholder={['DD-MM-YYYY', 'DD-MM-YYYY']}
            allowEmpty={[true, true]}
            onChange={(period) => list.setDraft({ period })}
          />
        </SysFilterItem>
        <SysFilterItem label={t('system.itemContentLabel')}>
          <TextInput
            value={list.draft.keyword}
            allowClear
            onChange={(e) => list.setDraft({ keyword: e.target.value })}
            onPressEnter={() => {
              if (!list.search()) void refetch();
            }}
          />
        </SysFilterItem>
      </SysFilterPanel>
      <SysSearchActions
        onReset={() => {
          if (!list.reset()) void refetch();
        }}
        onSearch={() => {
          if (!list.search()) void refetch();
        }}
        loading={isFetching}
      />
      <SysSectionHeader
        total={total}
        actions={
          <SysExcelButton
            onClick={() => excel.mutate(search)}
            loading={excel.isPending}
            disabled={total === 0}
          />
        }
        primaryActions={
          // Frame: [Excel Download] | [Fee Schedule] [New]
          <>
            <SysButton onClick={() => setScheduleOpen(true)}>{t('system.feeSchedule')}</SysButton>
            {canWrite && (
              <SysButton look="navy" onClick={() => setModal({ feeId: null })}>
                {t('common.new')}
              </SysButton>
            )}
          </>
        }
      />
      <SysTable<Fee>
        rowKey="feeId"
        className={styles.listTable}
        fill
        // Fixed columns + at least 240px of Fee Item Content; fits without scrolling from a 1920px screen.
        tableLayout="fixed"
        scroll={{ x: 1440 }}
        columns={getColumns()}
        dataSource={data?.content ?? []}
        loading={isFetching}
        onRowClick={(fee) => setModal({ feeId: fee.feeId })}
        sort={list.sort}
        onSortChange={list.setSort}
      />
      <SysPager page={list.page} pageSize={SYS_PAGE_SIZE} total={total} onChange={list.setPage} />
      {modal && (
        <FeeModal
          key={modal.feeId ?? 'new'}
          feeId={modal.feeId}
          canWrite={canWrite}
          onClose={() => setModal(null)}
        />
      )}
      {scheduleOpen && (
        <FeeScheduleModal canWrite={canWrite} onClose={() => setScheduleOpen(false)} />
      )}
    </SysPage>
  );
}
