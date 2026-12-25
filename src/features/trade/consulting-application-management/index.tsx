import { useTranslation } from 'react-i18next';
import { useOwnPageTitle } from '@/components/layout/page-header-slot-context';
import TradeApplicationBoard from '../_shared/TradeApplicationBoard';

/** Consulting Application Management (menu A05010300). */
export default function ConsultingApplicationManagement() {
  useOwnPageTitle();
  const { t } = useTranslation();
  return (
    <TradeApplicationBoard kind="consulting" title={t('trade.titles.consultingApplication')} />
  );
}
