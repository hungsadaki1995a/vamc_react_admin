import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import {
  StatusBadge,
  SysButton,
  SysEmpty,
  SysSectionHeader,
  SysTable,
} from '@/components/common/sys-ui/SysListUi';
import { SYS_MESSAGES } from '@/config/sys-messages';
import { useOpenDetail } from '@/hooks/use-detail-handoff';
import { useNotify } from '@/hooks/use-notify';
import { errorMessage } from '@/utils/system-utils';
import type { NplLotNpl } from '@/api/npl/npl-api';
import { NPL_MENU, compareNumber, compareText, formatMoney } from '../npl-management/npl-utils';
import PanelLoadError from '../_shared/PanelLoadError';
import SelectedInfo from '../_shared/SelectedInfo';
import AddNplPopup from './AddNplPopup';
import { principalTotal } from './lot-utils';
import { useNplLot, useNplLotNpls, useRefreshNplLot, useSaveNplLotNpls } from './use-npl-lots';
import styles from './npl-lot-management.module.scss';

// Component NPLs of the selected LOT. Added and excluded NPLs stay on the screen until [Save].

const NO_NPLS: NplLotNpl[] = [];

const money = (value: number | undefined, npl: NplLotNpl) =>
  formatMoney(value, npl.crncCd || undefined);

interface ComponentNplPanelProps {
  /** Selected LOT; the caller remounts the panel (`key`) when it changes. */
  lotId: string | null;
  canWrite: boolean;
  /** Whether there are added or excluded NPLs to save. */
  onDirtyChange: (dirty: boolean) => void;
}

export default function ComponentNplPanel({
  lotId,
  canWrite,
  onDirtyChange,
}: ComponentNplPanelProps) {
  const { t } = useTranslation();
  const { toast } = useNotify();
  const openNpl = useOpenDetail(NPL_MENU);
  const lot = useNplLot(lotId);
  const npls = useNplLotNpls(lotId);
  const save = useSaveNplLotNpls();
  const refreshLot = useRefreshNplLot();
  /** Edited list; null = as saved. */
  const [draft, setDraft] = useState<NplLotNpl[] | null>(null);
  const [checked, setChecked] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);

  const saved = npls.data ?? NO_NPLS;
  const rows = draft ?? saved;
  const loaded = Boolean(lot.data && npls.data);
  const locked = lot.data?.compositionLockedYn === 'Y';
  const editable = loaded && !locked && !save.isPending;

  const change = (next: NplLotNpl[]) => {
    const same =
      next.length === saved.length && next.every((npl) => saved.some((s) => s.bndCd === npl.bndCd));
    setDraft(same ? null : next);
    onDirtyChange(!same);
  };

  const handleExclude = () => {
    change(rows.filter((npl) => !checked.includes(npl.bndCd)));
    setChecked([]);
  };

  const handleSave = async () => {
    if (!lotId) return;
    try {
      await save.mutateAsync({ bndLotId: lotId, bndCds: rows.map((npl) => npl.bndCd) });
      setDraft(null);
      onDirtyChange(false);
      toast.success(SYS_MESSAGES.updated);
    } catch (error) {
      toast.error(errorMessage(error));
      void refreshLot(lotId);
    }
  };

  const columns: TableColumnsType<NplLotNpl> = [
    {
      title: t('npl.management.columns.nplCode'),
      dataIndex: 'bndCd',
      width: 112,
      align: 'center',
      sorter: (a, b) => compareText(a.bndCd, b.bndCd),
      render: (v: string) =>
        openNpl ? (
          <button type="button" className={styles.nplLink} onClick={() => openNpl(v)}>
            {v}
          </button>
        ) : (
          v
        ),
    },
    {
      title: t('npl.management.columns.nplName'),
      dataIndex: 'bndNm',
      ellipsis: true,
      sorter: (a, b) => compareText(a.bndNm, b.bndNm),
      render: (v?: string) => v || '-',
    },
    {
      title: t('npl.management.columns.debtor'),
      dataIndex: 'rprsDbtrCd',
      width: 108,
      align: 'center',
      ellipsis: true,
      sorter: (a, b) => compareText(a.rprsDbtrCd, b.rprsDbtrCd),
      render: (v?: string) => v || '-',
    },
    {
      title: t('npl.management.columns.totalPrincipal'),
      dataIndex: 'prnBlnc',
      width: 128,
      align: 'right',
      ellipsis: true,
      sorter: (a, b) => compareNumber(a.prnBlnc, b.prnBlnc),
      render: money,
    },
    {
      title: t('npl.management.columns.collaterals'),
      dataIndex: 'cltrAstCnt',
      width: 80,
      align: 'right',
      ellipsis: true,
      sorter: (a, b) => compareNumber(a.cltrAstCnt, b.cltrAstCnt),
      render: (v?: number) => v ?? 0,
    },
    {
      title: t('npl.lot.columns.proposedSalePrice'),
      dataIndex: 'prpDspslPrc',
      width: 128,
      align: 'right',
      ellipsis: true,
      sorter: (a, b) => compareNumber(a.prpDspslPrc, b.prpDspslPrc),
      render: money,
    },
  ];

  const renderBody = () => {
    if (!lotId) return <SysEmpty>{t('messages.npl.lotSelect')}</SysEmpty>;
    const error = lot.error ?? npls.error;
    if (error && !loaded) {
      return (
        <PanelLoadError
          error={error}
          onRetry={() => {
            void lot.refetch();
            void npls.refetch();
          }}
        />
      );
    }
    return (
      <>
        <SelectedInfo
          items={[
            { label: t('npl.lot.columns.lotCode'), value: lot.data?.bndLotNo },
            { label: t('npl.lot.columns.lotName'), value: lot.data?.bndLotNm, grow: true },
            { label: t('npl.management.columns.totalPrincipal'), value: principalTotal(rows) },
          ]}
        />
        {locked && <p className={styles.locked}>{t('messages.npl.lotLocked')}</p>}
        <SysTable<NplLotNpl>
          fill
          tableLayout="fixed"
          scroll={{ x: 740 }}
          rowKey="bndCd"
          columns={columns}
          dataSource={rows}
          loading={lot.isLoading || npls.isLoading || save.isPending}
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
        title={t('npl.lot.componentNpls')}
        total={rows.length}
        totalNote={
          draft ? (
            <StatusBadge tone="orange">{t('npl.common.unsavedChanges')}</StatusBadge>
          ) : undefined
        }
        actions={
          canWrite && (
            <>
              <SysButton disabled={!editable || checked.length === 0} onClick={handleExclude}>
                {t('npl.lot.exclude')}
              </SysButton>
              <SysButton disabled={!editable} onClick={() => setAdding(true)}>
                {t('npl.lot.addNpl')}
              </SysButton>
              <SysButton
                look="navy"
                disabled={!editable || !draft}
                onClick={() => void handleSave()}
              >
                {t('npl.common.save')}
              </SysButton>
            </>
          )
        }
      />
      <div className={styles.panelBody}>{renderBody()}</div>

      {adding && lotId && (
        <AddNplPopup
          lotId={lotId}
          current={rows}
          excluded={saved.filter((npl) => !rows.some((row) => row.bndCd === npl.bndCd))}
          onAdd={(added) => {
            change([...rows, ...added]);
            setAdding(false);
          }}
          onClose={() => setAdding(false)}
        />
      )}
    </>
  );
}
