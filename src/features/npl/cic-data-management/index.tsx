import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ContentTabs } from '@/components/common';
import { SysPage, SysTitleBar } from '@/components/common/sys-ui/SysListUi';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import BulkRegistrationTab from './BulkRegistrationTab';
import CicRecordTab from './CicRecordTab';
import { COLLATERAL_SHEET, DEBT_SHEET } from './cic-fields';

// CIC Data Management (menu A04010000): Bulk Registration (VPA04010002), Debt / Collateral Asset (VPA04010001).

type TabKey = 'bulk' | 'debt' | 'collateral';

export default function CicDataManagement() {
  const { t } = useTranslation();
  const { canWrite } = useMenuPermission();
  const [tab, setTab] = useState<TabKey>('bulk');
  const title = t('npl.cic.title');
  const breadcrumb = [t('npl.common.breadcrumbRoot'), title];
  const tabs: { key: TabKey; label: string }[] = [
    { key: 'bulk', label: t('npl.cic.tabs.bulk') },
    { key: 'debt', label: t('npl.cic.tabs.debt') },
    { key: 'collateral', label: t('npl.cic.tabs.collateral') },
  ];

  return (
    <SysPage fill>
      <SysTitleBar title={title} breadcrumb={breadcrumb} />
      <ContentTabs<TabKey> items={tabs} activeKey={tab} onChange={setTab} ariaLabel={title} />
      {tab === 'bulk' && <BulkRegistrationTab canWrite={canWrite} />}
      {tab === 'debt' && <CicRecordTab key="debt" config={DEBT_SHEET} canWrite={canWrite} />}
      {tab === 'collateral' && (
        <CicRecordTab key="collateral" config={COLLATERAL_SHEET} canWrite={canWrite} />
      )}
    </SysPage>
  );
}
