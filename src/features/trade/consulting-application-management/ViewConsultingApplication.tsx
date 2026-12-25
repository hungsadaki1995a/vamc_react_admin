import { useTradeApplication } from '../_shared/use-trade-applications';
import Popup from '@/components/common/popup/Popup';
import { applicationNo, type TradeApplicationDetail } from '@/api/trade/trade-api';
import { formatDmy } from '@/utils/date-format';
import { Field } from './ConsultingFields';
import { ConsultingTargets } from './ConsultingTargets';
import { memberTypes, itemName, feeText } from './consulting-display';
import { consultingTypes } from './filters';
import ConsultingContact from './ConsultingContact';
import s from './register.module.scss';

export default function ViewConsultingApplication({
  detail: d,
  onClose,
}: {
  detail: TradeApplicationDetail;
  onClose: () => void;
}) {
  return (
    <Popup
      open
      title="View Application"
      width={1200}
      className={s.modal}
      footerAlign="right"
      onCancel={onClose}
      cancelText="Close"
    >
      <div className={s.content}>
        <h2>Consulting Application</h2>
        <div className={s.grid}>
          <div className={s.pair}>
            <Field label="Application No.">{applicationNo(d)}</Field>
            <Field label="Application Date">{formatDmy(d.srvcAplyDmy).replaceAll('/', '-')}</Field>
          </div>
        </div>
        <section>
          <h3>Applicant Information</h3>
          <div className={s.grid}>
            <div className={s.pair}>
              <Field label="Individual/Organization Name">{d.mbrNm || '-'}</Field>
              <Field label="Member Code">
                {d.mbrNo} {memberTypes[d.mbrTypeCd || '']}
              </Field>
            </div>
            <ConsultingContact detail={d} changes={{}} />
          </div>
        </section>
        <section>
          <h3>Other Information</h3>
          <div className={s.grid}>
            <div className={s.pair}>
              <Field label="Currency">{d.crncCd || '-'}</Field>
              <Field label="Consulting Type">
                {d.cnsltTyCd ? consultingTypes[d.cnsltTyCd] : d.cnsltTyNm || '-'}
              </Field>
            </div>
          </div>
        </section>
        <section>
          <h3>Target NPLs/Collateral</h3>
          <ConsultingTargets npls={d.npls} lot={d.lot} collaterals={d.collaterals} />
        </section>
        <section>
          <h3>Consulting Purpose</h3>
          <div className={s.grid}>
            <Field label="Consulting Item">{itemName(d.feeArtclNm || '-')}</Field>
            <Field label="Estimated Fee">{feeText(d.feeEstimate)}</Field>
            <Field label="Consulting Purpose">{d.cnsltDmndPrpsCn || '-'}</Field>
          </div>
        </section>
      </div>
    </Popup>
  );
}
export function ConsultingViewer({ id, onClose }: { id: string; onClose: () => void }) {
  const { data, isLoading } = useTradeApplication('consulting', id);
  if (!data || data.srvcAplyId !== id)
    return (
      <Popup open width={420} title="View Application" onCancel={onClose} cancelText="Close">
        {isLoading ? 'Loading…' : 'Unable to load the application.'}
      </Popup>
    );
  return <ViewConsultingApplication detail={data} onClose={onClose} />;
}
