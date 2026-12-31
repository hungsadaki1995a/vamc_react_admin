import { useState } from 'react';
import i18n from '@/lib/i18n';
import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import { downloadListExcel } from '@/api/common/api-utils';
import type { PostSearchRequest } from '@/api/contents/faq-api';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import { useApiDownload } from '@/hooks/use-api-action';
import {
  DateTimeText,
  StatusBadge,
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
} from '@/components/common/sys-ui/SysListUi';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import { usePagedList } from '@/hooks/use-paged-list';
import type { FaqItem } from './faq.types';
import { buildFaqQueryParams, useFaqs } from './use-faqs';
import FaqDetailModal from './FaqDetailModal';
import styles from './faq-management.module.scss';

// FAQ Management - List (VPA07050001). As the design: no category filter or column — every category is listed.

/** Design: 16 rows per page. */
const PAGE_SIZE = 16;
const ALL = 'ALL';

const getPublishOptions = () => [
  { value: ALL, label: i18n.t('common.all') },
  { value: 'Y', label: i18n.t('content.published') },
  { value: 'N', label: i18n.t('content.unpublished') },
];

interface FaqFilter {
  published: string;
  keyword: string;
}

const INITIAL_FILTER: FaqFilter = { published: ALL, keyword: '' };

/**
 * Design column set and alignment; every column sorts on the server (`sorter: true`, key = API sort field).
 */
const getColumns = (): TableColumnsType<FaqItem> => [
  {
    title: 'ID',
    dataIndex: 'pstNo',
    key: 'pstNo',
    width: 80,
    align: 'center',
    sorter: true,
    render: (value?: string) => <span className={styles.idLink}>{value ?? '-'}</span>,
  },
  {
    title: i18n.t('content.publishStatus'),
    dataIndex: 'published',
    key: 'published',
    width: 120,
    align: 'center',
    sorter: true,
    render: (value?: string) =>
      value === 'Y' ? (
        <StatusBadge tone="blue">{i18n.t('content.published')}</StatusBadge>
      ) : (
        <StatusBadge>{i18n.t('content.unpublished')}</StatusBadge>
      ),
  },
  {
    title: i18n.t('content.displayOrder'),
    dataIndex: 'displayOrder',
    key: 'displayOrder',
    width: 125,
    align: 'center',
    sorter: true,
    // Unpublished posts have no display order.
    render: (value: number | undefined, row) =>
      row.published === 'Y' && value != null ? value : '-',
  },
  {
    title: i18n.t('content.question'),
    dataIndex: 'title',
    key: 'title',
    ellipsis: true,
    sorter: true,
  },
  {
    title: i18n.t('content.english'),
    dataIndex: 'hasEnglish',
    key: 'hasEnglish',
    width: 100,
    align: 'center',
    sorter: true,
    render: (value?: string) => (value === 'Y' ? 'Y' : '-'),
  },
  {
    title: i18n.t('content.createdDate'),
    dataIndex: 'crtDt',
    key: 'crtDt',
    width: 135,
    align: 'center',
    sorter: true,
    render: (value?: string) => <DateTimeText value={value} />,
  },
  {
    title: i18n.t('content.createdBy'),
    dataIndex: 'crtBy',
    key: 'crtBy',
    width: 120,
    ellipsis: true,
    sorter: true,
    // Design: account ID that created the post.
    render: (value?: string) => value || '-',
  },
  {
    title: i18n.t('common.modifiedDate'),
    dataIndex: 'mdfcnDt',
    key: 'mdfcnDt',
    width: 135,
    align: 'center',
    sorter: true,
    render: (value?: string | null) => <DateTimeText value={value} />,
  },
  {
    title: i18n.t('common.modifiedBy'),
    dataIndex: 'mdfcnBy',
    key: 'mdfcnBy',
    width: 120,
    ellipsis: true,
    sorter: true,
    render: (value?: string | null) => value || '-',
  },
];

type ModalState = { mode: 'create' } | { mode: 'detail'; faq: FaqItem } | null;

export default function FaqManagement() {
  const { t } = useTranslation();
  const { canWrite } = useMenuPermission();
  const list = usePagedList<FaqFilter>(INITIAL_FILTER, { pageSize: PAGE_SIZE });
  const params = {
    page: list.page,
    pageSize: PAGE_SIZE,
    sortBy: list.sort?.sortBy,
    sortDirection: list.sort?.sortDirection,
    ...list.applied,
  };
  const { items, total, isFetching, refetch } = useFaqs(params);
  const excel = useApiDownload((cond: PostSearchRequest) =>
    downloadListExcel('/api/v1/contents/faqs/excel', 'FAQ Management', {
      ...cond,
      sortBy: list.sort?.sortBy,
      sortDirection: list.sort?.sortDirection,
    }),
  );
  const [modal, setModal] = useState<ModalState>(null);

  const handleSearch = () => {
    if (!list.search({ keyword: list.draft.keyword.trim() })) void refetch();
  };
  const filtered = list.applied.published !== ALL || Boolean(list.applied.keyword);

  return (
    <SysPage>
      <SysTitleBar
        title={t('content.faqManagement')}
        breadcrumb={[t('content.contentManagement'), t('content.faqManagement')]}
      />
      <SysFilterPanel>
        <SysFilterItem label={t('content.publishStatus')}>
          <AppSelect
            value={list.draft.published}
            options={getPublishOptions()}
            onChange={(published) => list.setDraft({ published: String(published) })}
          />
        </SysFilterItem>
        <SysFilterItem label={t('content.question')}>
          <TextInput
            value={list.draft.keyword}
            allowClear
            maxLength={100}
            onChange={(e) => list.setDraft({ keyword: e.target.value })}
            onPressEnter={handleSearch}
          />
        </SysFilterItem>
      </SysFilterPanel>
      <SysSearchActions
        onReset={() => {
          if (!list.reset()) void refetch();
        }}
        onSearch={handleSearch}
        loading={isFetching}
      />
      <SysSectionHeader
        total={total}
        actions={
          <SysExcelButton
            onClick={() => excel.mutate(buildFaqQueryParams(params).cond)}
            loading={excel.isPending}
            disabled={total === 0}
          />
        }
        primaryActions={
          canWrite ? (
            <SysButton look="navy" onClick={() => setModal({ mode: 'create' })}>
              {t('common.new')}
            </SysButton>
          ) : undefined
        }
      />
      <SysTable<FaqItem>
        rowKey={(row) => row.pstNo || row.id}
        className={styles.listTable}
        fill
        tableLayout="fixed"
        columns={getColumns()}
        dataSource={items}
        loading={isFetching}
        onRowClick={(faq) => setModal({ mode: 'detail', faq })}
        sort={list.sort}
        onSortChange={list.setSort}
        locale={{
          emptyText: filtered
            ? t('messages.content.faq.noResults')
            : t('messages.content.faq.noPosts'),
        }}
      />
      <SysPager page={list.page} pageSize={PAGE_SIZE} total={total} onChange={list.setPage} />
      <FaqDetailModal
        visible={modal !== null}
        mode={modal?.mode ?? 'create'}
        faq={modal?.mode === 'detail' ? modal.faq : null}
        canWrite={canWrite}
        onClose={() => setModal(null)}
      />
    </SysPage>
  );
}
