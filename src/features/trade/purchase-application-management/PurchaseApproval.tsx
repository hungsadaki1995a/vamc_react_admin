import { useTranslation } from 'react-i18next';
import ApplicationApproval from '../_shared/ApplicationApproval';
import { moneyText } from '../_shared/application-display';
import { purchase } from './purchase-display';

/**
 * [Request Approval] of a purchase application: the listing and its prices beside the common rows. `running` is the
 * number of a purchase contract still running on the same NPL / LOT, for which the server refuses the request.
 */
export default function PurchaseApproval({
  id,
  running,
  onClose,
  onSent,
}: {
  id: string;
  running?: string;
  onClose: () => void;
  onSent: () => void;
}) {
  const { t } = useTranslation();
  return (
    <ApplicationApproval
      kind="purchase"
      id={id}
      onClose={onClose}
      onSent={onSent}
      warning={running && t('trade.application.popup.purchaseRunningRequest', { no: running })}
      details={(info) => [
        { label: t('trade.common.nplLotCode'), value: info.bndLotNo || info.bndCd || '-' },
        { label: t('trade.common.askingPrice'), value: moneyText(info.askPrc, info.crncCd) },
        {
          label: purchase('desiredPurchasePrice'),
          value: moneyText(info.prpDsplPrc, info.crncCd),
        },
      ]}
    />
  );
}
