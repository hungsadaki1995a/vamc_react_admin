import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import { ContentTabs } from '@/components/common';
import FullscreenLoading from '@/components/common/loading/FullscreenLoading';
import { StatusBadge, SysButton, SysSectionHeader, SysTable } from '@/components/common/sys-ui/SysListUi';
import { SysField, SysFieldGrid, SysFormModal, SysFormSection } from '@/components/common/sys-ui/SysFormUi';
import { useCommonCodes } from '@/hooks/use-common-codes';
import { useOpenDetail } from '@/hooks/use-detail-handoff';
import { useNotify } from '@/hooks/use-notify';
import { SYS_MESSAGES } from '@/config/sys-messages';
import { errorMessage, formatSysDateTime } from '@/utils/system-utils';
import type { NplCollateral, NplDetail, NplItem } from '@/api/npl/npl-api';
import DeleteRequestPopup from '../_shared/DeleteRequestPopup';
import NplFileSection from '../_shared/NplFileSection';
import { toSavedFile } from '../_shared/npl-file';
import NplFieldLabel from './NplFieldLabel';
import { AMOUNT_FIELDS, DISCLOSURE_FIELDS, EVALUATION_FIELDS, FULL_ROW_FIELDS, LOAN_FIELDS } from './npl-fields';
import type { NplFieldKey, NplValues } from './npl-fields';
import {
  COLLATERAL_MENU,
  DEBTOR_MENU,
  NPL_LABEL_WIDTH,
  NPL_POPUP_WIDTH,
  UNDER_CONTRACT,
  debtorType,
  disclosureStatus,
  displayValue,
  formatMoney,
  toCreditor,
  toNplValues,
} from './npl-utils';
import { useNpl, useSuspendDisclosure } from './use-npls';
import styles from './npl-management.module.scss';

// NPL Details (VPA040200P02). An NPL in a LOT shows one tab per NPL of the LOT, the first one at first; a single NPL
// has no LOT area. Items the server does not return yet are shown as "-".

interface NplDetailModalProps {
  bndCd: string;
  canWrite: boolean;
  /** List row of an NPL, for the employee names the detail API does not return. */
  findRow: (bndCd: string) => NplItem | undefined;
  onEdit: (npl: NplDetail) => void;
  onClose: () => void;
}

function NplGrid({ fields, values }: { fields: NplFieldKey[]; values: NplValues }) {
  return (
    <SysFieldGrid labelWidth={NPL_LABEL_WIDTH}>
      {fields.map((key) => (
        <SysField key={key} label={<NplFieldLabel name={key} />} span={FULL_ROW_FIELDS.has(key) ? 'full' : 1}>
          {displayValue(key, values)}
        </SysField>
      ))}
    </SysFieldGrid>
  );
}

export default function NplDetailModal({ bndCd, canWrite, findRow, onEdit, onClose }: NplDetailModalProps) {
  const { t } = useTranslation();
  const { toast, dialog } = useNotify();
  const [tab, setTab] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const openDebtor = useOpenDetail(DEBTOR_MENU);
  const openCollateral = useOpenDetail(COLLATERAL_MENU);
  const collateralTypes = useCommonCodes('CLTR_AST_TYPE_CD');
  const suspend = useSuspendDisclosure();

  // The clicked NPL tells the LOT; its first NPL is the default tab.
  const clicked = useNpl(bndCd);
  const lotCodes = clicked.data?.lot?.bndCds ?? [];
  const activeCd = tab ?? lotCodes[0] ?? (clicked.data ? bndCd : null);
  const active = useNpl(activeCd);
  const npl = active.data;
  const lot = clicked.data?.lot;
  const failed = clicked.error ?? active.error;

  /** Closes the popup first: it would stay on top of the opened screen. */
  const follow = (open: (key: string) => void, key: string) => {
    onClose();
    open(key);
  };

  const handleSuspend = () => {
    if (!npl) return;
    dialog.confirm({
      content: t('messages.npl.nplSuspendConfirm'),
      okText: 'Suspend Disclosure',
      cancelText: t('common.cancel'),
      onOk: async () => {
        try {
          await suspend.mutateAsync(npl.bndCd);
          toast.success(SYS_MESSAGES.updated);
        } catch (error) {
          toast.error(errorMessage(error));
        }
      },
    });
  };

  const handleRequestDeletion = () => {
    if (!npl) return;
    // E04 / E05: cannot be deleted.
    if (npl.lot) {
      dialog.error({ content: t('messages.npl.nplDeleteInLot') });
      return;
    }
    if (npl.bndSttsCd === UNDER_CONTRACT) {
      dialog.error({ content: t('messages.npl.nplDeleteInBrokerage') });
      return;
    }
    setDeleting(true);
  };

  const collateralColumns: TableColumnsType<NplCollateral> = [
    {
      title: 'Collateral Asset Code',
      dataIndex: 'cltrAstCd',
      width: '23%',
      align: 'center',
      render: (v?: string) =>
        v && openCollateral ? (
          <button type="button" className={styles.linkUnderlined} onClick={() => follow(openCollateral, v)}>
            {v}
          </button>
        ) : (
          v || '-'
        ),
    },
    {
      title: 'Collateral Category / Type',
      dataIndex: 'cltrAstTypeCd',
      width: '29%',
      align: 'center',
      render: (v?: string) => collateralTypes.find((type) => type.value === v)?.label ?? v ?? '-',
    },
    {
      title: 'Total Collateral Value',
      dataIndex: 'rcntCltrWrthAmt',
      width: '18%',
      align: 'right',
      render: (v: number | undefined, row) => (v == null ? '-' : `${formatMoney(v, row.crncCd)} ${row.crncCd ?? ''}`),
    },
    // TODO(schema): the detail API does not return the number of linked NPLs.
    { title: 'Linked NPLs', key: 'linked', align: 'right', render: () => '-' },
  ];

  const renderBody = (detail: NplDetail) => {
    const values = toNplValues(detail);
    const creditor = toCreditor(detail);
    const debtor = detail.debtors?.[0];
    const debtorCd = debtor?.dbtrCd;
    const collaterals = detail.collaterals ?? [];
    const files = detail.files ?? [];
    const evaluationGroup = detail.evaluation?.evlFileUnqId;
    const evaluationFiles = files.filter((file) => evaluationGroup && file.fileUnqId === evaluationGroup);
    const relatedFiles = files.filter((file) => !evaluationFiles.includes(file));
    const row = findRow(detail.bndCd);

    return (
      <>
        <SysFormSection title="Basic Information">
          <NplGrid fields={['nplCd', 'category', 'nplNm', 'nplEngNm', 'nplStatus']} values={values} />
        </SysFormSection>
        <SysFormSection title="Creditor Information">
          <SysFieldGrid labelWidth={NPL_LABEL_WIDTH}>
            <SysField label="Credit Institution Branch Name">{creditor?.branchNm ?? '-'}</SysField>
            <SysField label="Credit Institution Branch Code">{creditor?.branchCd ?? '-'}</SysField>
            <SysField label="Member Name">{creditor?.memberNm ?? '-'}</SysField>
            <SysField label="Member Code">{creditor?.memberCd ?? '-'}</SysField>
          </SysFieldGrid>
        </SysFormSection>
        <SysFormSection title="Loan Information">
          <NplGrid fields={LOAN_FIELDS} values={values} />
        </SysFormSection>
        <SysFormSection title="NPL Amount">
          <NplGrid fields={AMOUNT_FIELDS} values={values} />
        </SysFormSection>
        <SysFormSection title="Evaluation Information">
          <div className={styles.stack}>
            <NplGrid fields={EVALUATION_FIELDS} values={values} />
            {evaluationFiles.length > 0 && (
              <NplFileSection title="Evaluation Files" files={evaluationFiles.map(toSavedFile)} />
            )}
          </div>
        </SysFormSection>
        <SysFormSection
          title="Disclosure, Sale Information"
          actions={
            canWrite &&
            disclosureStatus(detail) === 'open' && (
              <SysButton loading={suspend.isPending} onClick={handleSuspend}>
                Suspend Disclosure
              </SysButton>
            )
          }
        >
          <NplGrid fields={DISCLOSURE_FIELDS} values={values} />
        </SysFormSection>
        <SysFormSection title="Link Information">
          <div className={styles.stack}>
            <div className={styles.subSection}>
              <SysSectionHeader title="Debtor" />
              <SysFieldGrid labelWidth={NPL_LABEL_WIDTH}>
                <SysField label="Debtor Code">
                  {debtorCd && openDebtor ? (
                    <button type="button" className={styles.linkUnderlined} onClick={() => follow(openDebtor, debtorCd)}>
                      {debtorCd}
                    </button>
                  ) : (
                    debtorCd || '-'
                  )}
                </SysField>
                <SysField label="Type">{debtorType(debtor?.dbtrTypeCd)}</SysField>
                {/* TODO(schema): the detail API does not return the number of linked NPLs. */}
                <SysField label="Linked NPLs" span="full">
                  -
                </SysField>
              </SysFieldGrid>
            </div>
            <div className={styles.subSection}>
              <SysSectionHeader title="Linked Collateral Assets" total={collaterals.length} />
              {/* Unsecured NPL: one "-" row. */}
              <SysTable<NplCollateral>
                rowKey={(collateral) => collateral.cltrAstCd ?? 'none'}
                tableLayout="fixed"
                columns={collateralColumns}
                dataSource={collaterals.length ? collaterals : [{}]}
              />
            </div>
          </div>
        </SysFormSection>
        {relatedFiles.length > 0 && <NplFileSection title="Related Files" files={relatedFiles.map(toSavedFile)} />}
        <div className={styles.audit}>
          <span>
            Registered : {row?.crtByNm ?? '-'}, {formatSysDateTime(detail.crtDt)}
          </span>
          <span>
            Modified : {row?.mdfcnByNm ?? '-'}, {formatSysDateTime(detail.mdfcnDt)}
          </span>
        </div>
      </>
    );
  };

  return (
    <>
      <SysFormModal
        open
        title="NPL Details"
        width={NPL_POPUP_WIDTH}
        submitText="Edit"
        cancelText="Close"
        submitDisabled={!npl}
        onSubmit={canWrite ? () => npl && onEdit(npl) : undefined}
        onCancel={onClose}
        leftActions={
          canWrite && (
            <SysButton look="danger" disabled={!npl} onClick={handleRequestDeletion}>
              Request Deletion
            </SysButton>
          )
        }
      >
        <div className={styles.sections}>
          {lot && activeCd && (
            <div className={styles.lot}>
              <div className={styles.lotTitle}>
                <StatusBadge tone="blue">LOT</StatusBadge>
                <strong>{lot.bndLotNo ?? lot.bndLotId}</strong>
                <span>NPL {lotCodes.length}</span>
              </div>
              <ContentTabs
                items={lotCodes.map((code) => ({ key: code, label: code }))}
                activeKey={activeCd}
                onChange={setTab}
                ariaLabel="NPLs of the LOT"
              />
            </div>
          )}
          {npl ? renderBody(npl) : <div className={styles.loading}>{failed && errorMessage(failed)}</div>}
        </div>
        <FullscreenLoading spinning={clicked.isFetching || active.isFetching} />
      </SysFormModal>
      {/* Beside the detail popup, not inside: a nested popup is stacked above the confirm dialogs. */}
      {deleting && npl && (
        <DeleteRequestPopup
          title="Request NPL Deletion"
          confirmMessage={t('messages.npl.nplDeleteConfirm')}
          // TODO(schema): no deletion request API yet; say so instead of pretending it was sent.
          onSubmit={() => {
            dialog.info({ content: t('messages.npl.nplDeleteUnavailable') });
          }}
          onClose={() => setDeleting(false)}
        />
      )}
    </>
  );
}
