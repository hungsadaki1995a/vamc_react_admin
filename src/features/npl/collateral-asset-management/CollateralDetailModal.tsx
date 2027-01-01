import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import FullscreenLoading from '@/components/common/loading/FullscreenLoading';
import { SysButton } from '@/components/common/sys-ui/SysListUi';
import {
  SysField,
  SysFieldGrid,
  SysFormModal,
  SysFormSection,
} from '@/components/common/sys-ui/SysFormUi';
import { useCommonCodes } from '@/hooks/use-common-codes';
import { useNotify } from '@/hooks/use-notify';
import { errorMessage, formatSysDateTime } from '@/utils/system-utils';
import { COLLATERAL_DELETION_PROCESS } from '@/api/npl/npl-api';
import type { CollateralAssetDetail } from '@/api/npl/npl-api';
import ApprovalInformation from '../_shared/ApprovalInformation';
import DeleteRequestPopup from '../_shared/DeleteRequestPopup';
import type { DeleteRequest } from '../_shared/DeleteRequestPopup';
import NplFileSection from '../_shared/NplFileSection';
import {
  NPL_LABEL_WIDTH,
  NPL_POPUP_WIDTH,
  NPL_STATUS,
  formatMoney,
} from '../npl-management/npl-utils';
import shared from '../npl-management/npl-management.module.scss';
import CollateralFieldLabel from './CollateralFieldLabel';
import LinkedNplTable from './LinkedNplTable';
import MediaSection from './MediaSection';
import { toCollateralFiles } from './collateral-files';
import {
  CLASSIFICATION_FIELDS,
  COLLATERAL_FIELDS,
  DESCRIPTION_FIELDS,
  LOCATION_FIELDS,
  MACHINERY_FIELDS,
  VALUE_FIELDS,
  VEHICLE_FIELDS,
} from './collateral-fields';
import type { CollateralField, CollateralFieldKey } from './collateral-fields';
import {
  LEGAL_ETC,
  MACHINERY,
  NOTARIZED,
  OWNED_BY,
  REGISTERED,
  VEHICLES,
  YES_NO,
  changedBy,
  childrenOf,
  codeLabel,
  formatArea,
  toOptions,
  toValues,
} from './collateral-utils';
import type { CollateralValues } from './collateral-utils';
import {
  useCheckCollateralDeletion,
  useCollateralAsset,
  useCollateralTypeTree,
  useLegalStatuses,
  useRequestCollateralDeletion,
} from './use-collateral-assets';
import styles from './collateral-asset.module.scss';

// Collateral Asset Details (VPA040300P02).

/** Label cells of the Description block (design). */
const DESCRIPTION_LABEL_WIDTH = 180;

/** Server codes blocking a deletion request (E04, E05). */
const BLOCKING_MESSAGES = {
  CLT009: 'messages.npl.cltrDeleteWaiting',
  NPL002: 'messages.npl.cltrDeleteInLot',
  NPL003: 'messages.npl.cltrDeleteInBrokerage',
} as const;
const isKnownBlocking = (code?: string): code is keyof typeof BLOCKING_MESSAGES =>
  !!code && code in BLOCKING_MESSAGES;

interface CollateralDetailModalProps {
  cltrAstCd: string;
  canWrite: boolean;
  onEdit: (asset: CollateralAssetDetail) => void;
  onClose: () => void;
}

export default function CollateralDetailModal({
  cltrAstCd,
  canWrite,
  onEdit,
  onClose,
}: CollateralDetailModalProps) {
  const { t } = useTranslation();
  const { toast, dialog } = useNotify();
  const [deleting, setDeleting] = useState(false);
  const { data: asset, error, isFetching } = useCollateralAsset(cltrAstCd);
  const tree = useCollateralTypeTree();
  const legalStatuses = useLegalStatuses();
  const weightUnits = useCommonCodes('WGT_UNT_CD');
  const checkDeletion = useCheckCollateralDeletion();
  const requestDeletion = useRequestCollateralDeletion();

  // Locked while a deletion request waits for approval, and once deleted.
  const locked = !asset || Boolean(asset.deletionRequest) || asset.delYn === 'Y';

  const handleRequestDeletion = async () => {
    try {
      const { data } = await checkDeletion.mutateAsync(cltrAstCd);
      const blocking = data?.blockingCodes?.[0];
      if (blocking || data?.deletableYn === 'N') {
        dialog.error({
          content: isKnownBlocking(blocking)
            ? t(BLOCKING_MESSAGES[blocking])
            : `${t('messages.api.requestFailed')} ${blocking ?? ''}`.trim(),
        });
        return;
      }
      setDeleting(true);
    } catch (failure) {
      toast.error(errorMessage(failure));
    }
  };

  const handleDelete = async (request: DeleteRequest) => {
    try {
      await requestDeletion.mutateAsync({ cltrAstCd, ...request });
      setDeleting(false);
      toast.success(t('messages.npl.cltrDeleteRequested'));
    } catch (failure) {
      toast.error(errorMessage(failure));
    }
  };

  const displayValue = (
    key: CollateralFieldKey,
    values: CollateralValues,
    detail: CollateralAssetDetail,
  ) => {
    const value = values[key];
    const field: CollateralField = COLLATERAL_FIELDS[key];
    const { cltrAstLclsfCd: category, cltrAstTypeCd: type, cltrAstClsfCd: subType } = values;
    if (!value) return '-';
    switch (key) {
      case 'cltrAstLclsfCd':
        return detail.cltrAstLclsfNm ?? codeLabel(toOptions(tree), value);
      case 'cltrAstTypeCd':
        return detail.cltrAstTypeNm ?? codeLabel(toOptions(childrenOf(tree, category)), value);
      case 'cltrAstClsfCd':
        return codeLabel(toOptions(childrenOf(tree, category, type)), value);
      case 'cltrAstDtlClsfCd':
        return codeLabel(toOptions(childrenOf(tree, category, type, subType)), value);
      case 'acinspYn':
        return codeLabel(YES_NO, value);
      case 'wgtUntCd':
        return codeLabel(weightUnits, value);
      case 'mctpvCd':
        return detail.characteristics?.[0]?.mctpvNm ?? value;
      case 'distCd':
        return detail.characteristics?.[0]?.distNm ?? value;
      case 'ladr':
        return formatArea(value);
      default: {
        if (field.type !== 'amount') return value;
        const currency = field.vnd ? 'VND' : (detail.crncCd ?? 'VND');
        return `${formatMoney(value, currency)} ${currency}`;
      }
    }
  };

  const renderBody = (detail: CollateralAssetDetail) => {
    const values = toValues(detail);
    const files = toCollateralFiles(detail);
    const legalStatus =
      legalStatuses.find((status) => status.cd === detail.cltrAstLglSttsCd)?.cdNm ??
      detail.cltrAstLglSttsNm ??
      detail.cltrAstLglSttsCd;
    const legalDetails =
      detail.cltrAstLglSttsCd === LEGAL_ETC ? detail.cltrAstLglSttsEtcCn : undefined;
    const joined = (...parts: (string | number | undefined)[]) =>
      parts.filter(Boolean).join(' ') || '-';

    const fields = (keys: CollateralFieldKey[]) =>
      keys.map((key) => {
        const { full }: CollateralField = COLLATERAL_FIELDS[key];
        return (
          <SysField key={key} label={<CollateralFieldLabel name={key} />} span={full ? 'full' : 1}>
            {displayValue(key, values, detail)}
          </SysField>
        );
      });
    const grid = (keys: CollateralFieldKey[]) => (
      <SysFieldGrid labelWidth={NPL_LABEL_WIDTH}>{fields(keys)}</SysFieldGrid>
    );

    return (
      <>
        <SysFormSection title="Basic Information">
          <SysFieldGrid labelWidth={NPL_LABEL_WIDTH}>
            {fields(['cltrAstCd', 'crdCltCd', 'cltrCtrtNo', 'ctrtDt'])}
            <SysField label={COLLATERAL_FIELDS.branchCd.label}>
              {detail.fnstBrnchCd ?? '-'}
            </SysField>
            {fields(['cltrAstNm', 'cltrAstEngNm'])}
            <SysField label={COLLATERAL_FIELDS.cltrAstSttsCd.label}>
              {detail.cltrAstSttsCd
                ? (NPL_STATUS[detail.cltrAstSttsCd] ?? detail.cltrAstSttsCd)
                : '-'}
            </SysField>
          </SysFieldGrid>
        </SysFormSection>

        <SysFormSection title="Classification">{grid(CLASSIFICATION_FIELDS)}</SysFormSection>

        <SysFormSection title="Value Information">
          <div className={shared.stack}>
            <SysFieldGrid labelWidth={NPL_LABEL_WIDTH}>
              <SysField label="Currency" span="full">
                {detail.crncCd ?? '-'}
              </SysField>
              {fields(VALUE_FIELDS)}
              {/* TODO(schema): no AI price service yet. */}
              <SysField label="AI Estimated Price" span="full">
                <div className={styles.aiPrice} data-spread>
                  <span>-</span>
                  {canWrite && (
                    <SysButton
                      onClick={() =>
                        dialog.info({ content: t('messages.npl.cltrAiPriceUnavailable') })
                      }
                    >
                      Calculate AI Estimated Price
                    </SysButton>
                  )}
                </div>
              </SysField>
            </SysFieldGrid>
            {files.evaluation.length > 0 && (
              <NplFileSection title="Evaluation Files" files={files.evaluation} />
            )}
          </div>
        </SysFormSection>

        <SysFormSection title="Rights Information">
          <SysFieldGrid labelWidth={NPL_LABEL_WIDTH}>
            {fields(['ownNam'])}
            <SysField label={COLLATERAL_FIELDS.ownTypCd.label}>
              {codeLabel(OWNED_BY, detail.ownTypCd) ?? '-'}
            </SysField>
            <SysField label={<CollateralFieldLabel name="cltrAstLglSttsCd" />}>
              {legalStatus ? `${legalStatus}${legalDetails ? ` (${legalDetails})` : ''}` : '-'}
            </SysField>
            <SysField label={COLLATERAL_FIELDS.notarYn.label}>
              {codeLabel(NOTARIZED, detail.notarYn) ?? '-'}
            </SysField>
            <SysField label={COLLATERAL_FIELDS.cltrRghtStngRegYn.label}>
              {codeLabel(REGISTERED, detail.cltrRghtStngRegYn) ?? '-'}
            </SysField>
            <SysField label={COLLATERAL_FIELDS.cltrAplcnScpCn.label} span="full">
              {detail.cltrAplcnScpCn || '-'}
            </SysField>
            <SysField label={COLLATERAL_FIELDS.jointBranch.label}>
              {joined(detail.jntBrnCd, detail.jntBrnNm)}
            </SysField>
            <SysField label={COLLATERAL_FIELDS.jointCustomer.label} span="full">
              {joined(detail.jntCusNum, detail.jntCusNam)}
            </SysField>
          </SysFieldGrid>
        </SysFormSection>

        <SysFormSection title="Location">{grid(LOCATION_FIELDS)}</SysFormSection>
        {detail.cltrAstTypeCd === VEHICLES && (
          <SysFormSection title="Vehicle Information">{grid(VEHICLE_FIELDS)}</SysFormSection>
        )}
        {detail.cltrAstTypeCd === MACHINERY && (
          <SysFormSection title="Machinery/Equipment Information">
            {grid(MACHINERY_FIELDS)}
          </SysFormSection>
        )}

        <SysFormSection title="Description">
          <SysFieldGrid columns={1} labelWidth={DESCRIPTION_LABEL_WIDTH}>
            {DESCRIPTION_FIELDS.map((key) => (
              <SysField key={key} label={COLLATERAL_FIELDS[key].label}>
                <span className={styles.multiline}>{values[key] || '-'}</span>
              </SysField>
            ))}
          </SysFieldGrid>
        </SysFormSection>

        <SysFormSection title="Link Information">
          <LinkedNplTable npls={detail.linkedNpls} onLeave={onClose} />
        </SysFormSection>

        {files.media.length > 0 && <MediaSection files={files.media} />}
        {files.legal.length > 0 && <NplFileSection title="Legal Documents" files={files.legal} />}

        <ApprovalInformation approval={detail.deletionApproval} />
        <div className={shared.audit}>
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
        title="Collateral Asset Details"
        width={NPL_POPUP_WIDTH}
        submitText="Edit"
        cancelText="Close"
        // Masked owner data would be saved over the real one.
        submitDisabled={locked || asset?.ownerPiiMaskedYn === 'Y'}
        onSubmit={canWrite ? () => asset && onEdit(asset) : undefined}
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
        <div className={shared.sections}>
          {asset ? (
            renderBody(asset)
          ) : (
            <div className={shared.loading}>{error && errorMessage(error)}</div>
          )}
        </div>
        <FullscreenLoading spinning={isFetching} />
      </SysFormModal>
      {/* Beside the detail popup, not inside: a nested popup is stacked above the confirm dialogs. */}
      {deleting && (
        <DeleteRequestPopup
          title="Request Collateral Asset Deletion"
          confirmMessage={t('messages.npl.cltrDeleteConfirm')}
          approvalProcess={COLLATERAL_DELETION_PROCESS}
          onSubmit={handleDelete}
          onClose={() => setDeleting(false)}
        />
      )}
    </>
  );
}
