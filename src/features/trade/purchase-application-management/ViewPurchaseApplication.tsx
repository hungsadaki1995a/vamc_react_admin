import { useTranslation } from 'react-i18next';
import ActionButton from '@/components/common/actions/ActionButton';
import Popup from '@/components/common/popup/Popup';
import { useNotify } from '@/hooks/use-notify';
import { applicationNo, type TradeApplicationDetail } from '@/api/trade/trade-api';
import { errorMessage } from '@/utils/system-utils';
import ApplicationContact from '../_shared/ApplicationContact';
import { Field } from '../_shared/ApplicationFields';
import { LinkedTargets } from '../_shared/ApplicationTargets';
import {
  consulting,
  dmyText,
  feeAmountText,
  memberTypeText,
  moneyText,
  targetText,
} from '../_shared/application-display';
import { useApplicationNationality } from '../_shared/use-application-details';
import { useOpenTradeFile } from '../_shared/use-trade-application-actions';
import { useTradeApplication } from '../_shared/use-trade-applications';
import { isLotApplication, nationalityText, purchase } from './purchase-display';
import form from '../_shared/application-form.module.scss';
import styles from './purchase.module.scss';

/** The customer's application as submitted, with the original attached to an offline one. */
export default function ViewPurchaseApplication({
  detail: d,
  onClose,
}: {
  detail: TradeApplicationDetail;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { toast } = useNotify();
  const nationality = useApplicationNationality('purchase', d.srvcAplyId);
  const openFile = useOpenTradeFile();
  const files = d.files ?? [];
  const open = (url: string) =>
    openFile.mutate(url, {
      onError: (error) => toast.error(errorMessage(error, t('messages.api.requestFailed'))),
    });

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
          <h2>{purchase('view.heading')}</h2>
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
          <h4>{targetText('applicantInformation')}</h4>
          <div className={form.table}>
            <div className={form.row}>
              <Field label={targetText('name')}>{d.mbrNm || '-'}</Field>
              <Field label={t('trade.common.memberCode')}>
                <span>
                  {d.mbrNo || '-'} <span className={form.sub}>{memberTypeText(d.mbrTypeCd)}</span>
                </span>
              </Field>
            </div>
            <div className={form.row}>
              <Field label={purchase('form.nationality')}>
                {nationalityText(nationality.data)}
              </Field>
            </div>
            <ApplicationContact detail={d} />
          </div>
        </section>
        <section>
          <h4>{targetText('otherInformation')}</h4>
          <div className={form.table}>
            <div className={form.row}>
              <Field label={t('trade.common.currency')}>{d.crncCd || '-'}</Field>
            </div>
          </div>
        </section>
        <section>
          <h4>{targetText('targetNpls')}</h4>
          <LinkedTargets npls={d.npls} lot={d.lot} />
        </section>
        <section>
          <h4>{purchase('form.purchaseInformation')}</h4>
          <div className={form.table}>
            <div className={form.row}>
              <Field
                label={
                  isLotApplication(d) ? targetText('askingPriceLot') : t('trade.common.askingPrice')
                }
              >
                {moneyText(d.askPrc, d.askCrncCd || d.crncCd)}
              </Field>
            </div>
            <div className={form.row}>
              <Field label={purchase('desiredPurchasePrice')}>
                {moneyText(d.prpDsplPrc, d.crncCd)}
              </Field>
            </div>
            <div className={form.row}>
              <Field label={targetText('estimatedFee')}>
                <span>{feeAmountText(d.feeEstimate)}</span>
                <span className={styles.feeNote}>ⓘ {targetText('feeNote')}</span>
              </Field>
            </div>
          </div>
        </section>
        {files.length > 0 && (
          <section>
            <h4>{t('trade.saleApplication.submittedFiles')}</h4>
            <ul className={styles.files}>
              {files.map((file) => (
                <li key={`${file.fileUnqId}-${file.fileSeq}`}>
                  <span>{file.fileNm || file.fileUnqId}</span>
                  {file.previewUrl && (
                    <ActionButton intent="text" onClick={() => open(file.previewUrl!)}>
                      {t('trade.common.preview')}
                    </ActionButton>
                  )}
                  {file.downloadUrl && (
                    <ActionButton intent="text" onClick={() => open(file.downloadUrl!)}>
                      {t('trade.common.download')}
                    </ActionButton>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </Popup>
  );
}

/** View Application by its id (Application Form of the list). */
export function PurchaseViewer({ id, onClose }: { id: string; onClose: () => void }) {
  const { t } = useTranslation();
  const { data, isLoading } = useTradeApplication('purchase', id);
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
  return <ViewPurchaseApplication detail={data} onClose={onClose} />;
}
