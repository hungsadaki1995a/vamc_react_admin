import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import type { TableColumnsType } from 'antd';
import { SysPager, SysTable } from '@/components/common/sys-ui/SysListUi';
import { SYS_PAGE_SIZE } from '@/config/sys-constants';
import { usePagedList } from '@/hooks/use-paged-list';
import { codeLabel } from '@/lib/i18n/code-label';
import type { CollateralSearchItem, CollateralSearchType } from '@/api/auction/auction-api';
import { PopupSearchField } from '../_shared/AuctionParts';
import AuctionPopup from '../_shared/AuctionPopup';
import { useCollateralSearch } from './use-auctions';

// Collateral Search popup (VPA060501P03): one collateral; the rows the server blocks cannot be selected.

interface CollateralFilter {
  searchType: CollateralSearchType;
  keyword: string;
}

const INITIAL_FILTER: CollateralFilter = { searchType: 'CLTR_AST_CD', keyword: '' };

const searchTypeOptions = (t: TFunction): { value: CollateralSearchType; label: string }[] => [
  { value: 'CLTR_AST_CD', label: t('auction.fields.collateralCode') },
  { value: 'CLTR_AST_NM', label: t('auction.fields.collateralName') },
];

const columnsOf = (t: TFunction): TableColumnsType<CollateralSearchItem> => [
  {
    title: t('auction.fields.collateralCode'),
    dataIndex: 'cltrAstCd',
    width: 201,
    align: 'center',
  },
  {
    title: t('auction.fields.collateralName'),
    dataIndex: 'cltrAstNm',
    render: (v?: string) => v || '-',
  },
];

export interface CollateralSearchPopupProps {
  /** Auction being edited; none while registering. */
  auctnNo?: string;
  onSelect: (collateral: CollateralSearchItem) => void;
  onClose: () => void;
}

export default function CollateralSearchPopup({
  auctnNo,
  onSelect,
  onClose,
}: CollateralSearchPopupProps) {
  const { t } = useTranslation();
  const list = usePagedList<CollateralFilter>(INITIAL_FILTER);
  const { data, isFetching, refetch } = useCollateralSearch(
    {
      searchType: list.applied.searchType,
      keyword: list.applied.keyword.trim() || undefined,
      auctnNo,
    },
    list.pageQuery,
  );
  const [picked, setPicked] = useState<CollateralSearchItem | null>(null);
  const total = data?.totalElements ?? 0;
  // A selection never outlives the rows it was made in.
  const search = () => {
    setPicked(null);
    if (!list.search()) void refetch();
  };

  return (
    <AuctionPopup
      width={800}
      title={t('auction.titles.collateralSearch')}
      heading={null}
      submitText={t('common.register')}
      submitDisabled={!picked}
      onSubmit={() => picked && onSelect(picked)}
      onCancel={onClose}
    >
      <PopupSearchField
        withButton
        label={t('auction.search.collaterals')}
        options={searchTypeOptions(t)}
        searchType={list.draft.searchType}
        keyword={list.draft.keyword}
        onChange={list.setDraft}
        onSearch={search}
      />
      <SysTable<CollateralSearchItem>
        rowKey="cltrAstCd"
        columns={columnsOf(t)}
        dataSource={data?.content ?? []}
        loading={isFetching}
        scroll={{ y: 320 }}
        onRowClick={(row) => row.selectable && setPicked(row)}
        selectedRowKey={picked?.cltrAstCd}
        rowSelection={{
          type: 'radio',
          columnWidth: 38,
          selectedRowKeys: picked ? [picked.cltrAstCd] : [],
          onChange: (_k, rows) => setPicked(rows[0] ?? null),
          getCheckboxProps: (row) => ({
            disabled: !row.selectable,
            title: codeLabel('auction.collateralBlock', row.blockRsnCd, ''),
          }),
        }}
      />
      <SysPager
        page={list.page}
        pageSize={SYS_PAGE_SIZE}
        total={total}
        onChange={(page) => {
          setPicked(null);
          list.setPage(page);
        }}
      />
    </AuctionPopup>
  );
}
