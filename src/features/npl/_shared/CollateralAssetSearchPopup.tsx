import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import {
  SysFilterItem,
  SysFilterPanel,
  SysPager,
  SysSearchActions,
  SysSectionHeader,
  SysTable,
} from '@/components/common/sys-ui/SysListUi';
import { SysFormModal } from '@/components/common/sys-ui/SysFormUi';
import { ALL, SYS_PAGE_SIZE } from '@/config/sys-constants';
import { usePagedList } from '@/hooks/use-paged-list';
import type { CollateralAssetItem } from '@/api/npl/npl-api';
import { toOptions } from '../collateral-asset-management/collateral-utils';
import { useCollateralTypeTree } from '../collateral-asset-management/use-collateral-assets';
import { collateralTypeText } from './collateral-type';
import { useCollateralAssetSearch } from './use-npl-popups';
import styles from './npl-popups.module.scss';

// Collateral Asset Search (common popup, Figma 4268:32968): several collateral assets at once. Assets already linked
// to the calling NPL are checked, fixed and marked (Linked). For NPL-Collateral Mapping [Add Collateral Asset].

interface Filter {
  cltrAstCd: string;
  cltrAstNm: string;
  cltrAstLclsfCd: string;
}

const INITIAL: Filter = { cltrAstCd: '', cltrAstNm: '', cltrAstLclsfCd: ALL };

interface CollateralAssetSearchPopupProps {
  linkedCodes?: string[];
  /** Newly picked assets only (without the linked ones). */
  onAdd: (assets: CollateralAssetItem[]) => void;
  onClose: () => void;
}

export default function CollateralAssetSearchPopup({
  linkedCodes = [],
  onAdd,
  onClose,
}: CollateralAssetSearchPopupProps) {
  const { t } = useTranslation();
  const categories = toOptions(useCollateralTypeTree());
  const list = usePagedList<Filter>(INITIAL);
  const { data, isFetching, refetch } = useCollateralAssetSearch(
    {
      cltrAstCd: list.applied.cltrAstCd.trim(),
      cltrAstNm: list.applied.cltrAstNm.trim(),
      cltrAstLclsfCd: list.applied.cltrAstLclsfCd,
    },
    list.pageQuery,
  );
  // Kept across pages and searches.
  const [picked, setPicked] = useState<CollateralAssetItem[]>([]);

  const isLinked = (code: string) => linkedCodes.includes(code);
  const toggle = (row: CollateralAssetItem) => {
    if (isLinked(row.cltrAstCd)) return;
    setPicked((current) =>
      current.some((asset) => asset.cltrAstCd === row.cltrAstCd)
        ? current.filter((asset) => asset.cltrAstCd !== row.cltrAstCd)
        : [...current, row],
    );
  };
  const total = data?.totalElements ?? 0;

  const search = () => {
    if (!list.search()) void refetch();
  };

  const columns: TableColumnsType<CollateralAssetItem> = [
    {
      title: t('npl.shared.collateralSearch.code'),
      dataIndex: 'cltrAstCd',
      sorter: true,
      align: 'center',
      ellipsis: true,
      render: (v: string) => (isLinked(v) ? t('npl.shared.withLinked', { name: v }) : v),
    },
    {
      title: t('npl.shared.collateralSearch.name'),
      dataIndex: 'cltrAstNm',
      sorter: true,
      width: 130,
      ellipsis: true,
      render: (v?: string) => v || '-',
    },
    {
      title: t('npl.shared.collateralSearch.type'),
      dataIndex: 'cltrAstTypeNm',
      sorter: true,
      width: 150,
      align: 'center',
      ellipsis: true,
      render: (v: string | undefined, row) =>
        collateralTypeText(row.cltrAstLclsfNm, v || row.cltrAstTypeCd) || '-',
    },
    {
      title: t('npl.shared.collateralSearch.linkedNpls'),
      dataIndex: 'bndCnt',
      sorter: true,
      width: 108,
      align: 'right',
      render: (v?: number) => v ?? 0,
    },
  ];

  return (
    <SysFormModal
      open
      width={700}
      title={t('npl.shared.collateralSearch.title')}
      submitText={t('trade.common.add')}
      submitDisabled={picked.length === 0}
      onSubmit={() => onAdd(picked)}
      onCancel={onClose}
    >
      <div className={styles.search}>
        <SysFilterPanel columns={2} className={styles.searchFilter}>
          <SysFilterItem label={t('npl.shared.collateralSearch.code')}>
            <TextInput
              value={list.draft.cltrAstCd}
              maxLength={50}
              onChange={(e) => list.setDraft({ cltrAstCd: e.target.value })}
              onPressEnter={search}
            />
          </SysFilterItem>
          <SysFilterItem label={t('npl.shared.collateralSearch.name')}>
            <TextInput
              value={list.draft.cltrAstNm}
              maxLength={100}
              onChange={(e) => list.setDraft({ cltrAstNm: e.target.value })}
              onPressEnter={search}
            />
          </SysFilterItem>
          <SysFilterItem label={t('npl.shared.collateralSearch.category')}>
            <AppSelect<string>
              value={list.draft.cltrAstLclsfCd}
              options={[{ value: ALL, label: t('common.all') }, ...categories]}
              onChange={(cltrAstLclsfCd) => list.setDraft({ cltrAstLclsfCd })}
            />
          </SysFilterItem>
        </SysFilterPanel>
        <SysSearchActions
          onReset={() => {
            if (!list.reset()) void refetch();
          }}
          onSearch={search}
          loading={isFetching}
        />
        <div className={styles.results}>
          <SysSectionHeader total={total} />
          <SysTable<CollateralAssetItem>
            className={styles.resultTable}
            rowKey="cltrAstCd"
            tableLayout="fixed"
            columns={columns}
            dataSource={data?.content ?? []}
            loading={isFetching}
            scroll={{ y: 286 }}
            sort={list.sort}
            onSortChange={list.setSort}
            onRowClick={toggle}
            rowSelection={{
              hideSelectAll: true,
              columnTitle: t('system.select'),
              columnWidth: 56,
              selectedRowKeys: [...linkedCodes, ...picked.map((asset) => asset.cltrAstCd)],
              getCheckboxProps: (row) => ({ disabled: isLinked(row.cltrAstCd) }),
              // antd keeps a checkbox click from reaching the row, so it toggles once.
              onSelect: toggle,
            }}
          />
          <SysPager
            page={list.page}
            pageSize={SYS_PAGE_SIZE}
            total={total}
            onChange={list.setPage}
          />
        </div>
      </div>
    </SysFormModal>
  );
}
