import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import { StatusBadge, SysSectionHeader, SysTable } from '@/components/common/sys-ui/SysListUi';
import { useOpenDetail } from '@/hooks/use-detail-handoff';
import type { CollateralLinkedNpl } from '@/api/npl/npl-api';
import {
  DEBTOR_MENU,
  DISCLOSURE_BY_CODE,
  DISCLOSURE_STATUS,
  NPL_MENU,
  formatMoney,
} from '../npl-management/npl-utils';
import shared from '../npl-management/npl-management.module.scss';
import { useLinkedNplDebtors } from './use-collateral-assets';

const NO_NPLS: CollateralLinkedNpl[] = [];

interface LinkedNplTableProps {
  npls?: CollateralLinkedNpl[];
  /** Closes the popup before another screen opens; without it the codes are plain text (Register/Edit). */
  onLeave?: () => void;
}

/** "Linked NPLs | Total n" of the detail and register/edit popups; links change only in NPL-Collateral Mapping. */
export default function LinkedNplTable({ npls = NO_NPLS, onLeave }: LinkedNplTableProps) {
  const { t } = useTranslation();
  const openNpl = useOpenDetail(NPL_MENU);
  const openDebtor = useOpenDetail(DEBTOR_MENU);
  const { data: debtors = {} } = useLinkedNplDebtors(npls.map((npl) => npl.bndCd));

  const link = (code: string | undefined, open: ((key: string) => void) | null) => {
    if (!code) return '-';
    if (!open || !onLeave) return code;
    return (
      <button
        type="button"
        className={shared.linkUnderlined}
        onClick={() => {
          onLeave();
          open(code);
        }}
      >
        {code}
      </button>
    );
  };

  const columns: TableColumnsType<CollateralLinkedNpl> = [
    {
      title: t('npl.collateral.columns.nplCode'),
      dataIndex: 'bndCd',
      width: 119,
      align: 'center',
      render: (v: string) => link(v, openNpl),
    },
    {
      title: t('npl.collateral.columns.loanContractNo'),
      dataIndex: 'loanCtrtNo',
      width: 140,
      align: 'center',
      render: (v?: string) => v || '-',
    },
    {
      title: t('npl.collateral.columns.debtor'),
      key: 'debtor',
      render: (_, npl) => link(debtors[npl.bndCd], openDebtor),
    },
    {
      title: t('npl.collateral.columns.outstandingPrincipal'),
      dataIndex: 'prnBlnc',
      width: 200,
      align: 'right',
      render: (v: number | undefined, npl) =>
        v == null ? '-' : `${formatMoney(v, npl.crncCd)} ${npl.crncCd ?? 'VND'}`,
    },
    {
      title: t('npl.collateral.columns.disclosureStatus'),
      dataIndex: 'expsrSttsCd',
      width: 140,
      align: 'center',
      render: (v?: string) => {
        const status = v ? DISCLOSURE_STATUS[DISCLOSURE_BY_CODE[v]] : undefined;
        return status ? <StatusBadge tone={status.tone}>{status.label}</StatusBadge> : (v ?? '-');
      },
    },
  ];

  return (
    <div className={shared.subSection}>
      <SysSectionHeader title={t('npl.collateral.sections.linkedNpls')} total={npls.length} />
      <SysTable<CollateralLinkedNpl>
        rowKey="bndCd"
        tableLayout="fixed"
        columns={columns}
        dataSource={npls}
        locale={{ emptyText: t('messages.npl.cltrNoLinkedNpl') }}
      />
    </div>
  );
}
