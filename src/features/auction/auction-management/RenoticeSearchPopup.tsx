import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import type { TableColumnsType } from 'antd';
import { SysPager, SysTable } from '@/components/common/sys-ui/SysListUi';
import { SYS_PAGE_SIZE } from '@/config/sys-constants';
import { usePagedList } from '@/hooks/use-paged-list';
import type { AuctionItem, AuctionSearchType } from '@/api/auction/auction-api';
import { PopupSearchField } from '../_shared/AuctionParts';
import AuctionPopup from '../_shared/AuctionPopup';
import { renoticeSearchTypeOptions } from '../_shared/auction-constants';
import { useRenoticeCandidates } from './use-auctions';

// Auction Search popup (VPA060501P04): previous auction of a re-notice, failed, suspended or won without a signature.

interface RenoticeFilter {
  searchType: AuctionSearchType;
  keyword: string;
}

const INITIAL_FILTER: RenoticeFilter = { searchType: 'AUCTN_NO', keyword: '' };

const columnsOf = (t: TFunction): TableColumnsType<AuctionItem> => [
  { title: t('auction.fields.auctionNo'), dataIndex: 'auctnNo', width: 201, align: 'center' },
  { title: t('auction.fields.auctionName'), dataIndex: 'auctnNm', ellipsis: true },
];

export interface RenoticeSearchPopupProps {
  /** The picked auction is being loaded. */
  loading: boolean;
  onSelect: (auction: AuctionItem) => void;
  onClose: () => void;
}

export default function RenoticeSearchPopup({
  loading,
  onSelect,
  onClose,
}: RenoticeSearchPopupProps) {
  const { t } = useTranslation();
  const list = usePagedList<RenoticeFilter>(INITIAL_FILTER);
  const { data, isFetching, refetch } = useRenoticeCandidates(
    {
      searchType: list.applied.searchType,
      keyword: list.applied.keyword.trim() || undefined,
    },
    list.pageQuery,
  );
  const [picked, setPicked] = useState<AuctionItem | null>(null);
  const total = data?.totalElements ?? 0;
  const search = () => {
    if (!list.search()) void refetch();
  };

  return (
    <AuctionPopup
      width={800}
      title={t('auction.titles.auctionSearch')}
      heading={null}
      submitText={t('common.register')}
      submitDisabled={!picked}
      submitting={loading}
      onSubmit={() => picked && onSelect(picked)}
      onCancel={onClose}
    >
      <PopupSearchField
        withButton
        label={t('auction.search.auctions')}
        options={renoticeSearchTypeOptions()}
        searchType={list.draft.searchType}
        keyword={list.draft.keyword}
        onChange={list.setDraft}
        onSearch={search}
      />
      <SysTable<AuctionItem>
        rowKey="auctnNo"
        columns={columnsOf(t)}
        dataSource={data?.content ?? []}
        loading={isFetching}
        scroll={{ y: 320 }}
        onRowClick={setPicked}
        selectedRowKey={picked?.auctnNo}
        rowSelection={{
          type: 'radio',
          columnWidth: 38,
          selectedRowKeys: picked ? [picked.auctnNo] : [],
          onChange: (_k, rows) => setPicked(rows[0] ?? null),
        }}
      />
      <SysPager page={list.page} pageSize={SYS_PAGE_SIZE} total={total} onChange={list.setPage} />
    </AuctionPopup>
  );
}
