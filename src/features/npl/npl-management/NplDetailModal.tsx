import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import { ContentTabs } from '@/components/common';
import FullscreenLoading from '@/components/common/loading/FullscreenLoading';
import {
  StatusBadge,
  SysButton,
  SysSectionHeader,
  SysTable,
} from '@/components/common/sys-ui/SysListUi';
import {
  SysField,
  SysFieldGrid,
  SysFormModal,
  SysFormSection,
} from '@/components/common/sys-ui/SysFormUi';
import { useCommonCodes } from '@/hooks/use-common-codes';
import { useOpenDetail } from '@/hooks/use-detail-handoff';
import { useNotify } from '@/hooks/use-notify';
import { SYS_MESSAGES } from '@/config/sys-messages';
import { errorMessage, formatSysDateTime } from '@/utils/system-utils';
import { NPL_DELETION_PROCESS } from '@/api/npl/npl-api';
import type { NplCollateral, NplDetail } from '@/api/npl/npl-api';
import ApprovalInformation from '../_shared/ApprovalInformation';
import DeleteRequestPopup from '../_shared/DeleteRequestPopup';
import type { DeleteRequest } from '../_shared/DeleteRequestPopup';
import NplFileSection from '../_shared/NplFileSection';
import { toSavedFile } from '../_shared/npl-file';
import { changedBy } from '../collateral-asset-management/collateral-utils';
import { useCollateralTypeTree } from '../collateral-asset-management/use-collateral-assets';
import NplFieldLabel from './NplFieldLabel';
import {
  AMOUNT_FIELDS,
  BLANK_AFTER_FIELDS,
  DEBTOR_LINK_FIELDS,
  DISCLOSURE_FIELDS,
  EVALUATION_FIELDS,
  FULL_ROW_FIELDS,
  LOAN_FIELDS,
} from './npl-fields';
import type { NplFieldKey, NplValues } from './npl-fields';
import {
  COLLATERAL_MENU,
  DEBTOR_MENU,
  NPL_LABEL_WIDTH,
  NPL_POPUP_WIDTH,
  debtorType,
  disclosureStatus,
  displayValue,
  formatMoney,
  toCreditor,
  toNplValues,
} from './npl-utils';
import {
  useCheckNplDeletion,
  useNpl,
  useNplFormCodes,
  useRequestNplDeletion,
  useSuspendDisclosure,
} from './use-npls';
import styles from './npl-management.module.scss';

// NPL Details (VPA040200P02). An NPL in a LOT shows one tab per NPL of the LOT, the first one at first; a single NPL
// has no LOT area. Empty items are shown as "-".

/** Blocking codes of the deletion check (the first one is shown). */
const BLOCKING_MESSAGES = {
  NPL005: 'messages.npl.nplDeleteWaiting',
  NPL002: 'messages.npl.nplDeleteInLot',
  NPL003: 'messages.npl.nplDeleteInBrokerage',
} as const;
const isKnownBlocking = (code?: string): code is keyof typeof BLOCKING_MESSAGES =>
  !!code && code in BLOCKING_MESSAGES;

interface NplDetailModalProps {
  bndCd: string;
  canWrite: boolean;
  onEdit: (npl: NplDetail) => void;
  onClose: () => void;
}

function NplGrid({ fields, values }: { fields: NplFieldKey[]; values: NplValues }) {
  return (
    <SysFieldGrid labelWidth={NPL_LABEL_WIDTH}>
      {fields.map((key) => (
        <Fragment key={key}>
          <SysField
            label={<NplFieldLabel name={key} />}
            span={FULL_ROW_FIELDS.has(key) ? 'full' : 1}
          >
            {displayValue(key, values)}
          </SysField>
          {BLANK_AFTER_FIELDS.has(key) && <SysField label="">{null}</SysField>}
        </Fragment>
      ))}
    </SysFieldGrid>
  );
}

export default function NplDetailModal({ bndCd, canWrite, onEdit, onClose }: NplDetailModalProps) {
  const { t } = useTranslation();
  const { toast, dialog } = useNotify();
  const [tab, setTab] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const openDebtor = useOpenDetail(DEBTOR_MENU);
  const openCollateral = useOpenDetail(COLLATERAL_MENU);
  const collateralTypes = useCommonCodes('CLTR_AST_TYPE_CD');
  const collateralTree = useCollateralTypeTree();
  const codes = useNplFormCodes();
  const suspend = useSuspendDisclosure();
  const checkDeletion = useCheckNplDeletion();
  const requestDeletion = useRequestNplDeletion();

  // The clicked NPL tells the LOT; its first NPL is the default tab.
  const clicked = useNpl(bndCd);
  const lotCodes = clicked.data?.lot?.bndCds ?? [];
  const activeCd = tab ?? lotCodes[0] ?? (clicked.data ? bndCd : null);
  const active = useNpl(activeCd);
  const npl = active.data;
  const lot = clicked.data?.lot;
  const failed = clicked.error ?? active.error;
  // [Edit] and [Request Deletion]: locked while a deletion request waits for approval, and once deleted.
  const locked = !npl || Boolean(npl.deletionRequest) || npl.delYn === 'Y';
  // An auction locks [Edit]; once awarded it opens again to record the Sale Information.
  const inAuction = npl?.inAuctnYn === 'Y' && npl.auctnAwrdYn !== 'Y';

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

  /** The server decides whether the shown NPL can be deleted; the Delete Request popup opens only then. */
  const handleRequestDeletion = async () => {
    if (!npl) return;
    try {
      const { data } = await checkDeletion.mutateAsync(npl.bndCd);
      const blocking = data?.blockingCodes?.[0];
      if (blocking || data?.deletableYn !== 'Y') {
        dialog.error({
          content: isKnownBlocking(blocking)
            ? t(BLOCKING_MESSAGES[blocking])
            : `${t('messages.api.requestFailed')} ${blocking ?? ''}`.trim(),
        });
        return;
      }
      setDeleting(true);
    } catch (failure) {
      dialog.error({ content: errorMessage(failure) });
    }
  };

  /** After the confirmation. The detail is fetched again before the popup closes, so the buttons are locked by then. */
  const handleDelete = async (request: DeleteRequest) => {
    if (!npl) return;
    try {
      await requestDeletion.mutateAsync({ bndCd: npl.bndCd, ...request });
      setDeleting(false);
      toast.success(t('messages.npl.nplDeleteRequested'));
    } catch (failure) {
      dialog.error({ content: errorMessage(failure) });
    }
  };

  /** `Real Estate > Land`. */
  const collateralTypeText = (code?: string) => {
    if (!code) return '-';
    const category = collateralTree.find(({ children }) => children?.some(({ cd }) => cd === code));
    const type =
      category?.children?.find(({ cd }) => cd === code)?.nm ??
      collateralTypes.find(({ value }) => value === code)?.label ??
      code;
    return category ? `${category.nm} > ${type}` : type;
  };

  const collateralColumns: TableColumnsType<NplCollateral> = [
    {
      title: 'Collateral Asset Code',
      dataIndex: 'cltrAstCd',
      width: '23%',
      align: 'center',
      render: (v?: string) =>
        v && openCollateral ? (
          <button
            type="button"
            className={styles.linkUnderlined}
            onClick={() => follow(openCollateral, v)}
          >
            {v}
          </button>
        ) : (
          v || '-'
        ),
    },
    {
      title: 'Collateral Type',
      dataIndex: 'cltrAstTypeCd',
      width: '29%',
      align: 'center',
      render: collateralTypeText,
    },
    {
      title: 'Total Collateral Value',
      dataIndex: 'totCltAmt',
      width: '18%',
      align: 'right',
      render: (v?: number) => (v == null ? '-' : `${formatMoney(v, 'VND')} VND`),
    },
    {
      title: 'Linked NPLs',
      dataIndex: 'lnkdBndCnt',
      align: 'right',
      render: (v?: number) => v ?? '-',
    },
  ];

  const renderBody = (detail: NplDetail) => {
    const values = toNplValues(detail, codes);
    const creditor = toCreditor(detail);
    const debtor = detail.debtors?.[0];
    const debtorCd = debtor?.dbtrCd;
    const collaterals = detail.collaterals ?? [];
    const evaluationFiles = detail.evaluation?.files ?? [];
    const relatedFiles = detail.files ?? [];

    return (
      <>
        <SysFormSection title="Basic Information">
          <NplGrid
            fields={['nplCd', 'category', 'nplNm', 'nplEngNm', 'nplStatus']}
            values={values}
          />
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
              <NplGrid fields={DEBTOR_LINK_FIELDS} values={values} />
              <SysFieldGrid labelWidth={NPL_LABEL_WIDTH}>
                <SysField label="Debtor Code">
                  {debtorCd && openDebtor ? (
                    <button
                      type="button"
                      className={styles.linkUnderlined}
                      onClick={() => follow(openDebtor, debtorCd)}
                    >
                      {debtorCd}
                    </button>
                  ) : (
                    debtorCd || '-'
                  )}
                </SysField>
                <SysField label="Type">{debtorType(debtor?.dbtrTypeCd)}</SysField>
                <SysField label="Linked NPLs" span="full">
                  {debtor?.lnkdBndCnt ?? '-'}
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
        {relatedFiles.length > 0 && (
          <NplFileSection title="Related Files" files={relatedFiles.map(toSavedFile)} />
        )}
        <ApprovalInformation approval={detail.deletionApproval} />
        <div className={styles.audit}>
          <span>
            Registered : {changedBy(detail.crtByNm, detail.crtSrcCd)},{' '}
            {formatSysDateTime(detail.crtDt)}
          </span>
          <span>
            Modified : {changedBy(detail.mdfcnByNm, detail.mdfcnSrcCd)},{' '}
            {formatSysDateTime(detail.mdfcnDt)}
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
        submitDisabled={locked || inAuction}
        onSubmit={canWrite ? () => npl && onEdit(npl) : undefined}
        onCancel={onClose}
        leftActions={
          canWrite && (
            <SysButton
              look="danger"
              disabled={locked}
              loading={checkDeletion.isPending}
              onClick={() => void handleRequestDeletion()}
            >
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
          {npl ? (
            renderBody(npl)
          ) : (
            <div className={styles.loading}>{failed && errorMessage(failed)}</div>
          )}
        </div>
        <FullscreenLoading spinning={clicked.isFetching || active.isFetching} />
      </SysFormModal>
      {/* Beside the detail popup, not inside: a nested popup is stacked above the confirm dialogs. */}
      {deleting && npl && (
        <DeleteRequestPopup
          title="Request NPL Deletion"
          confirmMessage={t('messages.npl.nplDeleteConfirm')}
          approvalProcess={NPL_DELETION_PROCESS}
          onSubmit={handleDelete}
          onClose={() => setDeleting(false)}
        />
      )}
    </>
  );
}
