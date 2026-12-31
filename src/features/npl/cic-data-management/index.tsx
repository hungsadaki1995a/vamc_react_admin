import { useState } from 'react';
import { ContentTabs } from '@/components/common';
import { SysPage, SysTitleBar } from '@/components/common/sys-ui/SysListUi';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import BulkRegistrationTab from './BulkRegistrationTab';
import CicRecordTab from './CicRecordTab';
import { COLLATERAL_SHEET, DEBT_SHEET } from './cic-fields';
import { CIC_BREADCRUMB, CIC_TITLE } from './cic-utils';

// CIC Data Management (menu A04010000): Bulk Registration (VPA04010002), Debt / Collateral Asset (VPA04010001).

type TabKey = 'bulk' | 'debt' | 'collateral';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'bulk', label: 'Bulk Registration' },
  { key: 'debt', label: 'Debt' },
  { key: 'collateral', label: 'Collateral Asset' },
];

export default function CicDataManagement() {
  const { canWrite } = useMenuPermission();
  const [tab, setTab] = useState<TabKey>('bulk');

  return (
    <SysPage fill>
      <SysTitleBar title={CIC_TITLE} breadcrumb={CIC_BREADCRUMB} />
      <ContentTabs<TabKey> items={TABS} activeKey={tab} onChange={setTab} ariaLabel={CIC_TITLE} />
      {tab === 'bulk' && <BulkRegistrationTab canWrite={canWrite} />}
      {tab === 'debt' && <CicRecordTab key="debt" config={DEBT_SHEET} canWrite={canWrite} />}
      {tab === 'collateral' && (
        <CicRecordTab key="collateral" config={COLLATERAL_SHEET} canWrite={canWrite} />
      )}
    </SysPage>
  );
}
