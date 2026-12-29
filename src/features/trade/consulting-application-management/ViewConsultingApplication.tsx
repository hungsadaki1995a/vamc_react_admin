import { useTranslation } from 'react-i18next';
import Popup from '@/components/common/popup/Popup';
import { applicationNo, type TradeApplicationDetail } from '@/api/trade/trade-api';
import ApplicationContact from '../_shared/ApplicationContact';
import { Field } from '../_shared/ApplicationFields';
import { consulting, dmyText, memberTypeText } from '../_shared/application-display';
import { useTradeApplication } from '../_shared/use-trade-applications';
import { ConsultingTargets } from '../_shared/ConsultingTargets';
import { feeText, itemName, typeText } from './consulting-display';
import form from '../_shared/application-form.module.scss';
import styles from '../_shared/application-parts.module.scss';

/** The customer's application as submitted. */
export default function ViewConsultingApplication({
  detail: d,
  onClose,
}: {
  detail: TradeApplicationDetail;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const label = (key: string) =>
    t(`trade.saleApplication.detail.details.${key}` as never) as string;
  return (
    <Popup
      open
      title={consulting('view.title')}
      width={1200}
      className={form.popup}
      footerAlign="right"
      onCancel={onClose}
      cancelText={t('messages.dialog.close')}
    >
      <div className={form.content}>
        <div className={form.titleRow}>
          <h2>{consulting('view.heading')}</h2>
        </div>
        <div className={form.table}>
          <div className={form.row}>
            <Field label={t('trade.common.applicationNo')}>{applicationNo(d)}</Field>
            <Field label={t('trade.application.board.applicationDate')}>
              {dmyText(d.srvcAplyDmy)}
            </Field>
          </div>
        </div>
        <section>
          <h4>{label('applicantInformation')}</h4>
          <div className={form.table}>
            <div className={form.row}>
              <Field label={label('name')}>{d.mbrNm || '-'}</Field>
              <Field label={t('trade.common.memberCode')}>
                <span>
                  {d.mbrNo || '-'} <span className={form.sub}>{memberTypeText(d.mbrTypeCd)}</span>
                </span>
              </Field>
            </div>
            <ApplicationContact detail={d} />
          </div>
        </section>
        <section>
          <h4>{label('otherInformation')}</h4>
          <div className={form.table}>
            <div className={form.row}>
              <Field label={t('trade.common.currency')}>{d.crncCd || '-'}</Field>
              <Field label={t('trade.common.consultingType')}>
                {typeText(d.cnsltTyCd, d.cnsltTyNm)}
              </Field>
            </div>
          </div>
        </section>
        <section>
          <h4>{label('targetNpls')}</h4>
          <ConsultingTargets npls={d.npls} lot={d.lot} collaterals={d.collaterals} />
        </section>
        <section>
          <h4>{consulting('form.purposeSection')}</h4>
          <div className={form.table}>
            <div className={form.row}>
              <Field label={consulting('form.item')}>
                {d.feeArtclNm ? itemName(d.feeArtclNm) : '-'}
              </Field>
            </div>
            <div className={form.row}>
              <Field label={label('estimatedFee')}>{feeText(d.feeEstimate)}</Field>
            </div>
            <div className={form.row}>
              <Field label={consulting('form.purposeSection')}>
                <div className={styles.pre}>{d.cnsltDmndPrpsCn || '-'}</div>
              </Field>
            </div>
          </div>
        </section>
      </div>
    </Popup>
  );
}

export function ConsultingViewer({ id, onClose }: { id: string; onClose: () => void }) {
  const { t } = useTranslation();
  const { data, isLoading } = useTradeApplication('consulting', id);
  if (!data || data.srvcAplyId !== id)
    return (
      <Popup
        open
        width={420}
        title={consulting('view.title')}
        onCancel={onClose}
        cancelText={t('messages.dialog.close')}
      >
        {isLoading ? '…' : t('messages.trade.loadFailed')}
      </Popup>
    );
  return <ViewConsultingApplication detail={data} onClose={onClose} />;
}
