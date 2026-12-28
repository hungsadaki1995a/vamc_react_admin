import type { TFunction } from 'i18next';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import type { AboutHistory } from '@/api/contents/about-page-api';
import {
  DateTimeText,
  SysButton,
  SysPage,
  SysPager,
  SysSectionHeader,
  SysTable,
  SysTitleBar,
} from '@/components/common/sys-ui/SysListUi';
import { SYS_PAGE_SIZE } from '@/config/sys-constants';
import { usePagedList } from '@/hooks/use-paged-list';
import HistoryModal from './HistoryModal';
import { useAboutHistories } from './use-history';
import styles from './history-management.module.scss';

// History Management - List (VPA07100201): timeline items of user About > About VAMC > History.
// Default order = year ascending (same as the user timeline); header click sorts; row click opens the edit popup.

const DEFAULT_SORT = { sortBy: 'year', sortDirection: 'ASC' as const };

const historyColumns = (t: TFunction): TableColumnsType<AboutHistory> => [
  {
    title: t('messages.content.history.no'),
    dataIndex: 'no',
    sorter: true,
    align: 'center',
    width: 80,
    render: (v: number) => <span className={styles.noCell}>{v}</span>,
  },
  {
    title: t('messages.content.history.year'),
    dataIndex: 'year',
    sorter: true,
    align: 'center',
    width: 80,
  },
  {
    title: t('messages.content.history.periodVn'),
    dataIndex: 'periodVn',
    sorter: true,
    align: 'center',
    width: 160,
    ellipsis: true,
  },
  {
    title: t('messages.content.history.contentVn'),
    dataIndex: 'contentVn',
    sorter: true,
    ellipsis: true,
    onHeaderCell: () => ({ className: styles.centerHeader }),
  },
  {
    title: t('messages.content.history.modifiedDate'),
    dataIndex: 'mdfcnDt',
    sorter: true,
    align: 'center',
    width: 130,
    render: (v?: string) => <DateTimeText value={v} />,
  },
  {
    title: t('messages.content.history.modifiedBy'),
    dataIndex: 'mdfcnBy',
    sorter: true,
    width: 130,
    ellipsis: true,
    onHeaderCell: () => ({ className: styles.centerHeader }),
  },
];

/** Popup state: closed, register (null) or edit (post number). */
type ModalState = { pstNo: string | null } | null;

export default function HistoryManagement() {
  const { t } = useTranslation();
  const { canWrite } = useMenuPermission();
  const list = usePagedList<Record<string, never>>({}, { defaultSort: DEFAULT_SORT });
  const { data } = useAboutHistories(list.pageQuery);
  const [modal, setModal] = useState<ModalState>(null);
  const title = t('messages.content.history.title');
  const total = data?.totalElements ?? 0;

  return (
    <SysPage fill>
      <SysTitleBar
        title={title}
        breadcrumb={[
          t('messages.content.about.contentManagement'),
          t('messages.content.about.aboutManagement'),
          title,
        ]}
      />
      <SysSectionHeader
        total={total}
        primaryActions={
          canWrite && (
            <SysButton look="navy" onClick={() => setModal({ pstNo: null })}>
              {t('common.new')}
            </SysButton>
          )
        }
      />
      <div className={styles.listWrap}>
        <SysTable<AboutHistory>
          rowKey="pstNo"
          className={styles.list}
          fill
          tableLayout="fixed"
          columns={historyColumns(t)}
          dataSource={data?.content ?? []}
          onRowClick={(row) => setModal({ pstNo: row.pstNo })}
          sort={list.sort}
          onSortChange={(sort) => list.setSort(sort ?? DEFAULT_SORT)}
        />
        <SysPager page={list.page} pageSize={SYS_PAGE_SIZE} total={total} onChange={list.setPage} />
      </div>
      {modal && (
        <HistoryModal
          key={modal.pstNo ?? 'new'}
          pstNo={modal.pstNo}
          canWrite={canWrite}
          onClose={() => setModal(null)}
        />
      )}
    </SysPage>
  );
}
