import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ContentTabs } from '@/components/common';
import { SysNotAvailable, SysPage, SysTitleBar } from '@/components/common/sys-ui/SysListUi';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import BulkRegistrationTab from './BulkRegistrationTab';
import CicRecordTab from './CicRecordTab';
import { COLLATERAL_SHEET, DEBT_SHEET } from './cic-fields';
import type { CicRecord } from './cic-fields';
import { MOCK_COLLATERALS, MOCK_DEBTS } from './cic-mock-data';
import { CIC_BREADCRUMB, CIC_TITLE } from './cic-utils';

// CIC Data Management (menu A04010000): Bulk Registration (VPA04010002), Debt / Collateral Asset (VPA04010001).
// TODO(schema): no backend API yet: the lists run on sample data kept in this page, so registrations and edits stay
// while switching tabs (until the page is closed). The notice under the title says so; remove it with the sample data.

type TabKey = 'bulk' | 'debt' | 'collateral';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'bulk', label: 'Bulk Registration' },
  { key: 'debt', label: 'Debt' },
  { key: 'collateral', label: 'Collateral Asset' },
];

export default function CicDataManagement() {
  const { t } = useTranslation();
  const { canWrite } = useMenuPermission();
  const [tab, setTab] = useState<TabKey>('bulk');
  const [debts, setDebts] = useState<CicRecord[]>(MOCK_DEBTS);
  const [collaterals, setCollaterals] = useState<CicRecord[]>(MOCK_COLLATERALS);

  return (
    <SysPage fill>
      <SysTitleBar title={CIC_TITLE} breadcrumb={CIC_BREADCRUMB} />
      <SysNotAvailable title={t('messages.npl.cicDummyTitle')}>
        {t('messages.npl.cicDummyNotice')}
      </SysNotAvailable>
      <ContentTabs<TabKey> items={TABS} activeKey={tab} onChange={setTab} ariaLabel={CIC_TITLE} />
      {tab === 'bulk' && <BulkRegistrationTab canWrite={canWrite} />}
      {tab === 'debt' && (
        <CicRecordTab
          key="debt"
          config={DEBT_SHEET}
          records={debts}
          onChange={setDebts}
          canWrite={canWrite}
        />
      )}
      {tab === 'collateral' && (
        <CicRecordTab
          key="collateral"
          config={COLLATERAL_SHEET}
          records={collaterals}
          onChange={setCollaterals}
          canWrite={canWrite}
        />
      )}
    </SysPage>
  );
}
