import { useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ExclamationCircleOutlined } from '@ant-design/icons';
import type { TableColumnsType } from 'antd';
import {
  StatusBadge,
  SysButton,
  SysSectionHeader,
  SysTable,
} from '@/components/common/sys-ui/SysListUi';
import { useCommonCodes } from '@/hooks/use-common-codes';
import { useNotify } from '@/hooks/use-notify';
import { errorMessage } from '@/utils/system-utils';
import type { CollateralAssetItem, NplMappingCollateral } from '@/api/npl/npl-api';
import CollateralAssetSearchPopup from '../_shared/CollateralAssetSearchPopup';
import PanelLoadError from '../_shared/PanelLoadError';
import SelectedInfo from '../_shared/SelectedInfo';
import CollateralDetailModal from '../collateral-asset-management/CollateralDetailModal';
import shared from '../npl-management/npl-management.module.scss';
import { compareNumber, compareText } from '../npl-management/npl-utils';
import { LINK_MAX, appraisedValue, collateralCode, collateralType } from './mapping-utils';
import { useNplMapping, useReadPickedCollaterals, useSaveNplMapping } from './use-npl-mappings';
import styles from './npl-collateral-mapping.module.scss';

// Linked Collateral Assets of the selected NPL. Added and unlinked assets stay on the screen until [Save].

const NO_ROWS: NplMappingCollateral[] = [];
const nothing = () => undefined;

function Banner({ error, children }: { error?: boolean; children: ReactNode }) {
  return (
    <p className={styles.banner} data-error={error || undefined}>
      <ExclamationCircleOutlined />
      {children}
    </p>
  );
}

interface LinkedCollateralPanelProps {
  /** Selected NPL; the caller remounts the panel (`key`) when it changes. */
  bndCd: string | null;
  canWrite: boolean;
}

export default function LinkedCollateralPanel({ bndCd, canWrite }: LinkedCollateralPanelProps) {
  const { t } = useTranslation();
  const { toast, dialog } = useNotify();
  const collateralTypes = useCommonCodes('CLTR_AST_TYPE_CD');
  const { data: npl, error, isLoading, refetch } = useNplMapping(bndCd);
  const save = useSaveNplMapping();
  const readPicked = useReadPickedCollaterals();
  /** Edited list; null = as saved. */
  const [draft, setDraft] = useState<NplMappingCollateral[] | null>(null);
  const [checked, setChecked] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  const [detailCd, setDetailCd] = useState<string | null>(null);

  const saved = npl?.collaterals ?? NO_ROWS;
  const rows = draft ?? saved;
  const savedCodes = new Set(saved.map((row) => row.cltrAstCd));
  const isSaved = (row: NplMappingCollateral) => savedCodes.has(row.cltrAstCd);
  // Re-adding an unlinked asset can change the order without changing any links.
  const hasChanges = draft !== null && (draft.length !== saved.length || !draft.every(isSaved));
  const busy = save.isPending || readPicked.isPending;
  const editable = npl?.chgPsblCd === 'ALLOWED' && !busy;

  const canSave = canWrite && editable && hasChanges;

  const handleUnlink = () => {
    if (checked.length === 0) {
      dialog.error({ content: t('messages.npl.mapSelectToUnlink') });
      return;
    }
    setDraft(rows.filter((row) => !checked.includes(row.cltrAstCd)));
    setChecked([]);
  };

  const handleAdd = async (assets: CollateralAssetItem[]) => {
    if (rows.length + assets.length > LINK_MAX) {
      toast.error(t('messages.npl.mapLimit', { max: LINK_MAX }));
      return;
    }
    setAdding(false);
    const added = await readPicked.mutateAsync(assets);
    // An asset unlinked before and picked again is its saved row.
    setDraft([
      ...rows,
      ...added.map((row) => saved.find((s) => s.cltrAstCd === row.cltrAstCd) ?? row),
    ]);
  };

  const handleSave = async () => {
    if (!bndCd || !canSave) return;
    try {
      await save.mutateAsync({ bndCd, cltrAstCds: rows.map((row) => row.cltrAstCd) });
      setDraft(null);
      setChecked([]);
      dialog.info({ content: t('messages.npl.mapSaved') });
    } catch (failure) {
      toast.error(errorMessage(failure));
      // Link Change may be different now (e.g. the NPL joined a LOT).
      void refetch();
    }
  };

  const confirmSave = () => {
    dialog.confirm({
      content: t('messages.npl.mapSave'),
      okText: t('common.save'),
      cancelText: t('common.cancel'),
      onOk: () => void handleSave(),
    });
  };

  const resolveType = (row: NplMappingCollateral) =>
    row.cltrAstTypeNm ||
    collateralTypes.find((type) => type.value === row.cltrAstTypeCd)?.label ||
    collateralType(row) ||
    '-';

  const columns: TableColumnsType<NplMappingCollateral> = [
    {
      title: t('npl.mapping.columns.creditCollateralCode'),
      key: 'code',
      width: 166,
      align: 'center',
      ellipsis: true,
      sorter: (a, b) => compareText(collateralCode(a), collateralCode(b)),
      render: (_, row) => (
        <button type="button" className={shared.link} onClick={() => setDetailCd(row.cltrAstCd)}>
          {collateralCode(row)}
        </button>
      ),
    },
    {
      title: t('npl.mapping.columns.creditContractNo'),
      dataIndex: 'lonCtrNum',
      ellipsis: true,
      sorter: (a, b) => compareText(a.lonCtrNum, b.lonCtrNum),
      render: (v?: string) => v || '-',
    },
    {
      title: t('npl.mapping.columns.collateralType'),
      key: 'type',
      width: 130,
      align: 'center',
      ellipsis: true,
      sorter: (a, b) => compareText(resolveType(a), resolveType(b)),
      render: (_, row) => resolveType(row),
    },
    {
      title: t('npl.mapping.columns.latestAppraisedValueMil'),
      dataIndex: 'rcntCltrWrthAmt',
      width: 237,
      align: 'right',
      sorter: (a, b) => compareNumber(a.rcntCltrWrthAmt, b.rcntCltrWrthAmt),
      render: (_, row) => appraisedValue(row),
    },
    {
      title: t('npl.mapping.columns.linkedNpls'),
      dataIndex: 'linkedBndCnt',
      width: 116,
      align: 'right',
      sorter: (a, b) => compareNumber(a.linkedBndCnt, b.linkedBndCnt),
      render: (v?: number) => v ?? 0,
    },
  ];

  const renderBody = () => {
    if (error && !npl) return <PanelLoadError error={error} onRetry={() => void refetch()} />;
    return (
      <>
        {bndCd ? (
          <SelectedInfo
            items={[
              { label: t('npl.mapping.columns.nplCode'), value: bndCd },
              {
                label: t('npl.mapping.columns.loanContractNo'),
                value: npl?.loanCtrtNo,
                grow: true,
              },
              { label: t('npl.mapping.columns.debtor'), value: npl?.dbtrCd },
            ]}
          />
        ) : (
          <Banner>{t('messages.npl.mapSelect')}</Banner>
        )}
        {npl?.chgPsblCd === 'LOT' && (
          <Banner error>{t('messages.npl.mapInLot', { code: npl.bndLotNo || '-' })}</Banner>
        )}
        {npl?.chgPsblCd === 'BROKERAGE' && (
          <Banner error>{t('messages.npl.mapInBrokerage')}</Banner>
        )}
        <SysTable<NplMappingCollateral>
          fill
          className={`${styles.linkedTable} ${npl ? '' : styles.blank}`}
          tableLayout="fixed"
          scroll={{ x: 880 }}
          rowKey="cltrAstCd"
          columns={columns}
          dataSource={rows}
          loading={isLoading || busy}
          rowClassName={(row) => (isSaved(row) ? '' : styles.added)}
          rowSelection={
            canWrite
              ? {
                  columnWidth: 40,
                  selectedRowKeys: checked,
                  getCheckboxProps: () => ({ disabled: !editable }),
                  onChange: (keys) => setChecked(keys.map(String)),
                }
              : undefined
          }
        />
      </>
    );
  };

  return (
    <>
      <SysSectionHeader
        title={t('npl.mapping.linkedCollaterals')}
        total={rows.length}
        totalNote={
          hasChanges ? (
            <StatusBadge tone="orange">{t('npl.common.unsavedChanges')}</StatusBadge>
          ) : undefined
        }
        actions={
          canWrite && (
            <>
              <SysButton disabled={!editable} onClick={handleUnlink}>
                {t('npl.mapping.unlink')}
              </SysButton>
              <SysButton disabled={!editable} onClick={() => setAdding(true)}>
                {t('npl.mapping.addCollateralAsset')}
              </SysButton>
              <SysButton look="navy" disabled={!canSave} onClick={confirmSave}>
                {t('npl.common.save')}
              </SysButton>
            </>
          )
        }
      />
      <div className={styles.panelBody}>{renderBody()}</div>

      {adding && (
        <CollateralAssetSearchPopup
          linkedCodes={rows.map((row) => row.cltrAstCd)}
          onAdd={(assets) => void handleAdd(assets)}
          onClose={() => setAdding(false)}
        />
      )}
      {detailCd && (
        // Read only here: assets are edited in Collateral Asset Management.
        <CollateralDetailModal
          cltrAstCd={detailCd}
          canWrite={false}
          onEdit={nothing}
          onClose={() => setDetailCd(null)}
        />
      )}
    </>
  );
}
