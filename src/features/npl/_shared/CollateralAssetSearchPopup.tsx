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
import { useCommonCodes } from '@/hooks/use-common-codes';
import { usePagedList } from '@/hooks/use-paged-list';
import type { CollateralAssetItem } from '@/api/npl/npl-api';
import { useCollateralAssetSearch } from './use-npl-popups';
import styles from './npl-popups.module.scss';

// Collateral Asset Search (common popup, Figma 4268:32968): several collateral assets at once. Assets already linked
// to the calling NPL are checked, fixed and marked (Linked). For NPL-Collateral Mapping [Add Collateral Asset].

interface Filter {
  cltrAstCd: string;
  cltrAstNm: string;
  cltrAstTypeCd: string;
}

const INITIAL: Filter = { cltrAstCd: '', cltrAstNm: '', cltrAstTypeCd: ALL };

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
  const categories = useCommonCodes('CLTR_AST_TYPE_CD');
  const list = usePagedList<Filter>(INITIAL);
  const { data, isFetching, refetch } = useCollateralAssetSearch(
    {
      cltrAstCd: list.applied.cltrAstCd.trim(),
      cltrAstNm: list.applied.cltrAstNm.trim(),
      cltrAstTypeCd: list.applied.cltrAstTypeCd,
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
      title: t('npl.collateral.columns.code'),
      dataIndex: 'cltrAstCd',
      sorter: true,
      align: 'center',
      ellipsis: true,
      render: (v: string) => (isLinked(v) ? `${v} (${t('npl.common.linked')})` : v),
    },
    {
      title: t('npl.collateral.columns.name'),
      dataIndex: 'cltrAstNm',
      sorter: true,
      width: 130,
      ellipsis: true,
      render: (v?: string) => v || '-',
    },
    {
      title: t('npl.management.columns.collateralType'),
      dataIndex: 'cltrAstTypeNm',
      sorter: true,
      width: 150,
      align: 'center',
      ellipsis: true,
      render: (v: string | undefined, row) =>
        v ||
        categories.find((cat) => cat.value === row.cltrAstTypeCd)?.label ||
        row.cltrAstTypeCd ||
        '-',
    },
    {
      title: t('npl.mapping.columns.linkedNpls'),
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
      title={t('npl.mapping.collateralSearchTitle')}
      submitText={t('npl.lot.add')}
      submitDisabled={picked.length === 0}
      onSubmit={() => onAdd(picked)}
      onCancel={onClose}
    >
      <div className={styles.search}>
        <SysFilterPanel columns={2} className={styles.searchFilter}>
          <SysFilterItem label={t('npl.collateral.columns.code')}>
            <TextInput
              value={list.draft.cltrAstCd}
              maxLength={50}
              onChange={(e) => list.setDraft({ cltrAstCd: e.target.value })}
              onPressEnter={search}
            />
          </SysFilterItem>
          <SysFilterItem label={t('npl.collateral.columns.name')}>
            <TextInput
              value={list.draft.cltrAstNm}
              maxLength={100}
              onChange={(e) => list.setDraft({ cltrAstNm: e.target.value })}
              onPressEnter={search}
            />
          </SysFilterItem>
          <SysFilterItem label={t('npl.collateral.filters.category')}>
            <AppSelect<string>
              value={list.draft.cltrAstTypeCd}
              options={[{ value: ALL, label: t('npl.common.all') }, ...categories]}
              onChange={(cltrAstTypeCd) => list.setDraft({ cltrAstTypeCd })}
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
              columnTitle: t('npl.common.select'),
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
