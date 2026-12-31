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
  disclosureStatusLabel,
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
      title: t('npl.management.columns.nplCode'),
      dataIndex: 'bndCd',
      width: 119,
      align: 'center',
      render: (v: string) => link(v, openNpl),
    },
    // TODO(schema): the collateral detail does not return the loan contract number of the linked NPL.
    {
      title: t('npl.management.fields.loanCtrtNo'),
      key: 'loanCtrtNo',
      width: 140,
      align: 'center',
      render: () => '-',
    },
    {
      title: t('npl.management.columns.debtor'),
      key: 'debtor',
      render: (_, npl) => link(debtors[npl.bndCd], openDebtor),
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
