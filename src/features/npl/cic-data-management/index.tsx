import { useState } from 'react';
import type { ParseKeys } from 'i18next';
import { useTranslation } from 'react-i18next';
import { ContentTabs } from '@/components/common';
import { SysPage, SysTitleBar } from '@/components/common/sys-ui/SysListUi';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import BulkRegistrationTab from './BulkRegistrationTab';
import CicRecordTab from './CicRecordTab';
import { COLLATERAL_SHEET, DEBT_SHEET } from './cic-fields';

// CIC Data Management (menu A04010000): Bulk Registration (VPA04010002), Debt / Collateral Asset (VPA04010001).

type TabKey = 'bulk' | 'debt' | 'collateral';

const TABS: { key: TabKey; labelKey: ParseKeys }[] = [
  { key: 'bulk', labelKey: 'npl.cic.tabs.bulk' },
  { key: 'debt', labelKey: 'npl.cic.tabs.debt' },
  { key: 'collateral', labelKey: 'npl.cic.tabs.collateral' },
];

export default function CicDataManagement() {
  const { t } = useTranslation();
  const { canWrite } = useMenuPermission();
  const [tab, setTab] = useState<TabKey>('bulk');

  const title = t('npl.cic.title');

  return (
    <SysPage fill>
      <SysTitleBar title={title} breadcrumb={[t('npl.cic.parentMenu'), title]} />
      <ContentTabs<TabKey>
        items={TABS.map(({ key, labelKey }) => ({ key, label: t(labelKey) }))}
        activeKey={tab}
        onChange={setTab}
        ariaLabel={title}
      />
      {tab === 'bulk' && <BulkRegistrationTab canWrite={canWrite} />}
      {tab === 'debt' && <CicRecordTab key="debt" config={DEBT_SHEET} canWrite={canWrite} />}
      {tab === 'collateral' && (
        <CicRecordTab key="collateral" config={COLLATERAL_SHEET} canWrite={canWrite} />
      )}
    </SysPage>
  );
}
