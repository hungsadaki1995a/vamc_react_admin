import { useTranslation } from 'react-i18next';
import BrokerageContractBoard from '../_shared/BrokerageContractBoard';

/** Debt Sale Brokerage Contract Management (menu A05020200). */
export default function SaleContractManagement() {
  const { t } = useTranslation();
  return <BrokerageContractBoard kind="sale" title={t('trade.brokerageContract.sale.title')} />;
}
