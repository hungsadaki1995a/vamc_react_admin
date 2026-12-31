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
import DeleteRequestPopup from '../_shared/DeleteRequestPopup';
import type { DeleteRequest } from '../_shared/DeleteRequestPopup';
import NplFileSection from '../_shared/NplFileSection';
import {
  NPL_LABEL_WIDTH,
  NPL_POPUP_WIDTH,
  disclosureStatusLabel,
  formatMoney,
  saleStatusLabel,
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
  VEHICLES,
  changedBy,
  childrenOf,
  codeLabel,
  formatArea,
  notarizedOptions,
  ownedByOptions,
  registeredOptions,
  toOptions,
  toValues,
  yesNoOptions,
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

/** Server codes blocking a deletion request; E04 / E05 share the text of the NPL. */
const BLOCKING_MESSAGES = {
  CLT009: 'messages.npl.cltrDeleteWaiting',
  NPL002: 'messages.npl.nplDeleteInLot',
  NPL003: 'messages.npl.nplDeleteInBrokerage',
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
        return codeLabel(yesNoOptions(), value);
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

    const fieldLabel = (key: CollateralFieldKey) =>
      t(`npl.collateral.fields.${key}`, { defaultValue: COLLATERAL_FIELDS[key].label });
    const hasDisclosedNpl = (detail.linkedNpls ?? []).some(
      (npl) => npl.expsrSttsCd && npl.expsrSttsCd !== 'BF',
    );
    const statusText =
      !hasDisclosedNpl && detail.cltrAstSttsCd === 'SA'
        ? disclosureStatusLabel('before')
        : (saleStatusLabel(detail.cltrAstSttsCd) ?? '-');

    return (
      <>
        <SysFormSection title={t('npl.collateral.sections.basicInfo')}>
          <SysFieldGrid labelWidth={NPL_LABEL_WIDTH}>
            {fields(['cltrAstCd', 'crdCltCd'])}
            <SysField label={fieldLabel('branchCd')}>{detail.fnstBrnchCd ?? '-'}</SysField>
            {fields(['cltrAstNm', 'cltrAstEngNm'])}
            <SysField label={fieldLabel('cltrAstSttsCd')}>{statusText}</SysField>
          </SysFieldGrid>
        </SysFormSection>

        <SysFormSection title={t('npl.collateral.sections.classification')}>
          {grid(CLASSIFICATION_FIELDS)}
        </SysFormSection>

        <SysFormSection title={t('npl.collateral.sections.valueInfo')}>
          <div className={shared.stack}>
            <SysFieldGrid labelWidth={NPL_LABEL_WIDTH}>
              {fields(VALUE_FIELDS)}
              {/* TODO(schema): no AI price service yet. */}
              <SysField label={t('npl.collateral.aiEstimatedPrice')} span="full">
                <div className={styles.aiPrice} data-spread>
                  <span>-</span>
                  {canWrite && (
                    <SysButton
                      onClick={() =>
                        dialog.info({ content: t('messages.npl.cltrAiPriceUnavailable') })
                      }
                    >
                      {t('npl.collateral.calculateAiPrice')}
                    </SysButton>
                  )}
                </div>
              </SysField>
            </SysFieldGrid>
            {files.evaluation.length > 0 && (
              <NplFileSection
                title={t('npl.collateral.sections.evaluationFiles')}
                files={files.evaluation}
              />
            )}
          </div>
        </SysFormSection>

        <SysFormSection title={t('npl.collateral.sections.rightsInfo')}>
          <SysFieldGrid labelWidth={NPL_LABEL_WIDTH}>
            {fields(['ownNam'])}
            <SysField label={fieldLabel('ownTypCd')}>
              {codeLabel(ownedByOptions(), detail.ownTypCd) ?? '-'}
            </SysField>
            <SysField label={<CollateralFieldLabel name="cltrAstLglSttsCd" />}>
              {legalStatus ? `${legalStatus}${legalDetails ? ` (${legalDetails})` : ''}` : '-'}
            </SysField>
            <SysField label={fieldLabel('notarYn')}>
              {codeLabel(notarizedOptions(), detail.notarYn) ?? '-'}
            </SysField>
            <SysField label={fieldLabel('cltrRghtStngRegYn')}>
              {codeLabel(registeredOptions(), detail.cltrRghtStngRegYn) ?? '-'}
            </SysField>
            <SysField label={fieldLabel('jointBranch')}>
              {joined(detail.jntBrnCd, detail.jntBrnNm)}
            </SysField>
            <SysField label={fieldLabel('jointCustomer')} span="full">
              {joined(detail.jntCusNum, detail.jntCusNam)}
            </SysField>
          </SysFieldGrid>
        </SysFormSection>

        <SysFormSection title={t('npl.collateral.sections.location')}>
          {grid(LOCATION_FIELDS)}
        </SysFormSection>
        {detail.cltrAstTypeCd === VEHICLES && (
          <SysFormSection title={t('npl.collateral.sections.vehicleInfo')}>
            {grid(VEHICLE_FIELDS)}
          </SysFormSection>
        )}
        {detail.cltrAstTypeCd === MACHINERY && (
          <SysFormSection title={t('npl.collateral.sections.machineryInfo')}>
            {grid(MACHINERY_FIELDS)}
          </SysFormSection>
        )}

        <SysFormSection title={t('npl.collateral.sections.description')}>
          <SysFieldGrid columns={1} labelWidth={DESCRIPTION_LABEL_WIDTH}>
            {DESCRIPTION_FIELDS.map((key) => (
              <SysField key={key} label={fieldLabel(key)}>
                <span className={styles.multiline}>{values[key] || '-'}</span>
              </SysField>
            ))}
          </SysFieldGrid>
        </SysFormSection>

        <SysFormSection title={t('npl.collateral.sections.linkInfo')}>
          <LinkedNplTable npls={detail.linkedNpls} onLeave={onClose} />
        </SysFormSection>

        {files.media.length > 0 && <MediaSection files={files.media} />}
        {files.legal.length > 0 && (
          <NplFileSection title={t('npl.collateral.sections.legalDocuments')} files={files.legal} />
        )}

        <div className={shared.audit}>
          <span>
            {t('npl.common.registered')} : {changedBy(detail.crtByNm, detail.crtSrcCd)},{' '}
            {formatSysDateTime(detail.crtDt)}
          </span>
          <span>
            {t('npl.common.modified')} : {changedBy(detail.mdfcnByNm, detail.mdfcnSrcCd)},{' '}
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
        title={t('npl.collateral.detailTitle')}
        width={NPL_POPUP_WIDTH}
        submitText={t('npl.common.edit')}
        cancelText={t('npl.common.close')}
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
              {t('npl.common.deletePopup.requestDeletion')}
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
          title={t('npl.collateral.requestDeletionTitle')}
          confirmMessage={t('messages.npl.cltrDeleteConfirm')}
          approvalProcess={COLLATERAL_DELETION_PROCESS}
          onSubmit={handleDelete}
          onClose={() => setDeleting(false)}
        />
      )}
    </>
  );
}
