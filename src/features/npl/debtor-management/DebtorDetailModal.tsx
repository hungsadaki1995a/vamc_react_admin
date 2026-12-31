import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import FullscreenLoading from '@/components/common/loading/FullscreenLoading';
import { StatusBadge, SysSectionHeader, SysTable } from '@/components/common/sys-ui/SysListUi';
import {
  SysField,
  SysFieldGrid,
  SysFormModal,
  SysFormSection,
} from '@/components/common/sys-ui/SysFormUi';
import { useCommonCodes } from '@/hooks/use-common-codes';
import { useOpenDetail } from '@/hooks/use-detail-handoff';
import { errorMessage, formatSysDateTime } from '@/utils/system-utils';
import type { CollateralLinkedNpl, DebtorDetail } from '@/api/npl/npl-api';
import NplFileSection from '../_shared/NplFileSection';
import { toSavedFile } from '../_shared/npl-file';
import { changedBy, codeLabel } from '../collateral-asset-management/collateral-utils';
import {
  DISCLOSURE_BY_CODE,
  DISCLOSURE_STATUS,
  NPL_LABEL_WIDTH,
  NPL_MENU,
  NPL_POPUP_WIDTH,
  disclosureStatusLabel,
  formatMoney,
} from '../npl-management/npl-utils';
import shared from '../npl-management/npl-management.module.scss';
import DebtorFieldLabel from './DebtorFieldLabel';
import { CORPORATE_FIELDS, DEBTOR_FIELDS, identityFields } from './debtor-fields';
import type { DebtorField, DebtorFieldKey } from './debtor-fields';
import {
  CORPORATE,
  DELETED,
  businessStatusOptions,
  codeWithName,
  customerTypeOptions,
  debtorStatusOptions,
  principalTexts,
  toDebtorValues,
} from './debtor-utils';
import type { DebtorValues } from './debtor-utils';
import { useDebtor } from './use-debtors';
import styles from './debtor-management.module.scss';

// Debtor Details (VPA040400P02). Personal data is shown in clear; the server audits the read.

interface DebtorDetailModalProps {
  dbtrCd: string;
  canWrite: boolean;
  onEdit: (debtor: DebtorDetail) => void;
  onClose: () => void;
}

export default function DebtorDetailModal({
  dbtrCd,
  canWrite,
  onEdit,
  onClose,
}: DebtorDetailModalProps) {
  const { t } = useTranslation();
  const { data: debtor, error, isFetching } = useDebtor(dbtrCd);
  const idTypes = useCommonCodes('UII_SE_CD');
  const attitudes = useCommonCodes('DBTR_CRDNT_ATT_GRD_NO');
  const actions = useCommonCodes('CIC_NPL_PRCS_CD');
  const enterpriseTypes = useCommonCodes('ENT_SHP_CD');
  const openNpl = useOpenDetail(NPL_MENU);

  const displayValue = (key: DebtorFieldKey, values: DebtorValues, detail: DebtorDetail) => {
    const value = values[key];
    if (!value) return '-';
    switch (key) {
      case 'dbtrTypeCd':
        return codeLabel(customerTypeOptions(), value);
      case 'uiiSeCd':
        return codeLabel(idTypes, value);
      case 'mctpvCd':
        return detail.mctpvNm ?? value;
      case 'distCd':
        return detail.distNm ?? value;
      case 'dbtrCrdntAttGrdNo':
        return codeLabel(attitudes, value);
      case 'entSalsSttsYn':
        return codeLabel(businessStatusOptions(), value);
      case 'actTknCd':
        return codeLabel(actions, value);
      case 'entShpCd':
        return codeLabel(enterpriseTypes, value);
      case 'empCnt':
        return Number(value).toLocaleString('vi-VN');
      case 'cptl':
        return `${formatMoney(value, detail.crncCd ?? 'VND')} ${detail.crncCd ?? 'VND'}`;
      default:
        return value;
    }
  };

  const nplColumns: TableColumnsType<CollateralLinkedNpl> = [
    {
      title: t('npl.management.columns.nplCode'),
      dataIndex: 'bndCd',
      align: 'center',
      render: (v: string) =>
        openNpl ? (
          <button
            type="button"
            className={shared.linkUnderlined}
            onClick={() => {
              onClose();
              openNpl(v);
            }}
          >
            {v}
          </button>
        ) : (
          v
        ),
    },
    {
      title: t('npl.management.columns.totalPrincipal'),
      dataIndex: 'prnBlnc',
      width: 200,
      align: 'right',
      render: (v: number | undefined, npl) =>
        v == null ? '-' : `${formatMoney(v, npl.crncCd)} ${npl.crncCd ?? 'VND'}`,
    },
    {
      title: t('npl.management.columns.disclosureStatus'),
      dataIndex: 'expsrSttsCd',
      width: 140,
      align: 'center',
      render: (v?: string) => {
        const key = v ? DISCLOSURE_BY_CODE[v] : undefined;
        return key ? (
          <StatusBadge tone={DISCLOSURE_STATUS[key].tone}>{disclosureStatusLabel(key)}</StatusBadge>
        ) : (
          (v ?? '-')
        );
      },
    },
  ];

  const renderBody = (detail: DebtorDetail) => {
    const values = toDebtorValues(detail);
    const corporate = detail.dbtrTypeCd === CORPORATE;
    const npls = detail.linkedNpls ?? [];
    const files = (detail.files ?? []).map(toSavedFile);
    const principals = principalTexts(detail.totPrnBlncs);

    const fields = (keys: DebtorFieldKey[], fullRow: DebtorFieldKey[] = []) =>
      keys.map((key) => {
        const { full }: DebtorField = DEBTOR_FIELDS[key];
        return (
          <SysField
            key={key}
            label={<DebtorFieldLabel name={key} />}
            span={full || fullRow.includes(key) ? 'full' : 1}
          >
            {displayValue(key, values, detail)}
          </SysField>
        );
      });

    return (
      <>
        <SysFormSection title={t('npl.debtor.sections.basicInfo')}>
          <SysFieldGrid labelWidth={NPL_LABEL_WIDTH}>
            {fields(['dbtrCd'])}
            <SysField label={t('npl.debtor.debtorStatus')}>
              {codeLabel(debtorStatusOptions(), detail.dbtrSttsCd) ?? '-'}
            </SysField>
            {fields(['dbtrTypeCd', 'dbtrNm', 'dbtrEngNm', 'crdtrDbtrCd'])}
            <SysField label={t('npl.common.creditor.fiCode')}>
              {codeWithName(detail.fnstCd, detail.fnstNm) || '-'}
            </SysField>
            <SysField label={t('npl.common.creditor.branchCode')}>
              {codeWithName(detail.fnstBrnchCd, detail.fnstBrnchNm) || '-'}
            </SysField>
            {fields(['cicCd'], ['cicCd'])}
          </SysFieldGrid>
        </SysFormSection>

        <SysFormSection title={t('npl.debtor.sections.identityContact')}>
          <SysFieldGrid labelWidth={NPL_LABEL_WIDTH}>
            {fields(identityFields(corporate), corporate ? ['telNum'] : [])}
          </SysFieldGrid>
        </SysFormSection>

        {corporate && (
          <SysFormSection title={t('npl.debtor.sections.corporateInfo')}>
            <SysFieldGrid labelWidth={NPL_LABEL_WIDTH}>{fields(CORPORATE_FIELDS)}</SysFieldGrid>
          </SysFormSection>
        )}

        <SysFormSection title={t('npl.debtor.sections.linkInfo')}>
          <div className={shared.subSection}>
            <SysSectionHeader title={t('npl.debtor.sections.linkedNpls')} total={npls.length} />
            <SysTable<CollateralLinkedNpl>
              rowKey="bndCd"
              tableLayout="fixed"
              columns={nplColumns}
              dataSource={npls}
              locale={{ emptyText: t('messages.npl.cltrNoLinkedNpl') }}
            />
            <SysFieldGrid labelWidth={NPL_LABEL_WIDTH}>
              <SysField label={t('npl.debtor.columns.npls')}>
                {detail.linkedNplCnt ?? npls.length}
              </SysField>
              <SysField label={t('npl.debtor.columns.totalPrincipal')}>
                <span className={styles.lines}>{principals.join('\n') || '-'}</span>
              </SysField>
              <SysField label={t('npl.debtor.columns.collaterals')} span="full">
                {detail.cltrCnt ?? 0}
              </SysField>
            </SysFieldGrid>
          </div>
        </SysFormSection>

        {files.length > 0 && (
          <NplFileSection title={t('npl.debtor.sections.relatedFiles')} files={files} />
        )}

        <div className={shared.audit}>
          <span>
            {t('npl.common.registered')} : {detail.crtByNm || '-'},{' '}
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
    <SysFormModal
      open
      title={t('npl.debtor.detailTitle')}
      width={NPL_POPUP_WIDTH}
      submitText={t('npl.common.edit')}
      cancelText={t('npl.common.close')}
      // Masked personal data would be saved over the real one.
      submitDisabled={!debtor || debtor.piiMaskedYn === 'Y' || debtor.dbtrSttsCd === DELETED}
      onSubmit={canWrite ? () => debtor && onEdit(debtor) : undefined}
      onCancel={onClose}
    >
      <div className={shared.sections}>
        {debtor ? (
          renderBody(debtor)
        ) : (
          <div className={shared.loading}>{error && errorMessage(error)}</div>
        )}
      </div>
      <FullscreenLoading spinning={isFetching} />
    </SysFormModal>
  );
}
