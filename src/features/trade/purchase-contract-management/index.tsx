import { useTranslation } from 'react-i18next';
import BrokerageContractBoard from '../_shared/BrokerageContractBoard';

/** Debt Purchase Brokerage Contract Management (menu A05020100). */
export default function PurchaseContractManagement() {
  const { t } = useTranslation();
  return (
    <BrokerageContractBoard kind="purchase" title={t('trade.brokerageContract.purchase.title')} />
  );
}
