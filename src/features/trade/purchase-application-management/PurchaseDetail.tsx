import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import ActionButton from '@/components/common/actions/ActionButton';
import StatusBadge from '@/components/common/badge/StatusBadge';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import Popup from '@/components/common/popup/Popup';
import { useOpenDetail } from '@/hooks/use-detail-handoff';
import { applicationNo } from '@/api/trade/trade-api';
import type { TradeApplicationDetail } from '@/api/trade/trade-api';
import MemberDetailModal from '@/features/member/member-list/MemberDetailModal';
import { memberItemFor } from '@/features/member/member-list/use-members';
import ApplicationContact from '../_shared/ApplicationContact';
import {
  CollapsibleBlock as Block,
  DocumentChecklist,
  Field,
  ProgressStepper,
  Summary,
} from '../_shared/ApplicationFields';
import type { Phase, StepBadge } from '../_shared/ApplicationFields';
import ApplicationHistory from '../_shared/ApplicationHistory';
import { LinkedTargets } from '../_shared/ApplicationTargets';
import {
  STEPS,
  approvalOf,
  channelText,
  common,
  currentStep,
  dateText,
  displayStatusOf,
  dmyText,
  feeAmountText,
  isApplicationOpen,
  memberTypeText,
  moneyText,
  statusText,
  targetText,
} from '../_shared/application-display';
import { STATUSES } from '../_shared/application-filters';
import type { DisplayStatus } from '../_shared/application-filters';
import { DetailFooter } from '../_shared/PopupFooters';
import { useApplicationNationality } from '../_shared/use-application-details';
import { useApplicationDocuments } from '../_shared/use-application-documents';
import { useTradeApplication } from '../_shared/use-trade-applications';
import PurchaseApproval from './PurchaseApproval';
import ViewPurchaseApplication from './ViewPurchaseApplication';
import { isLotApplication, nationalityText, purchase } from './purchase-display';
import form from '../_shared/application-form.module.scss';
import parts from '../_shared/application-parts.module.scss';
import styles from './purchase.module.scss';

// Debt Purchase Brokerage Application Details (VPA050101P02, Figma 5029:150509, policies 5029:151006). Read only:
// [Edit] hands over to Register/Edit (VPA050101P01).

/** Debt Purchase Brokerage Contract Management: the contract created on acceptance opens there. */
const CONTRACT_MENU = 'A05020100';
const DETAILS = 'details';

export default function PurchaseDetail({
  id,
  status,
  canWrite,
  onClose,
  onEdit,
}: {
  id: string;
  /** Status of the list row: tells whether [Edit] is offered before the details are read. */
  status?: DisplayStatus;
  canWrite: boolean;
  onClose: () => void;
  onEdit: () => void;
}) {
  const { t } = useTranslation();
  const { data, isFetching, isError } = useTradeApplication('purchase', id);
  const d = data && data.srvcAplyId === id ? data : undefined;

  if (!d) {
    return (
      <Popup
        open
        width={1200}
        title={purchase('detail.title')}
        className={form.popup}
        onCancel={onClose}
        footer={
          <DetailFooter
            canEdit={canWrite && !!status && isApplicationOpen(status)}
            loading
            onClose={onClose}
            onEdit={onEdit}
          />
        }
      >
        <LoadingSpinner spinning={isFetching}>
          <div style={{ minHeight: 240 }}>{isError ? t('messages.trade.loadFailed') : null}</div>
        </LoadingSpinner>
      </Popup>
    );
  }
  return <Details key={id} detail={d} canWrite={canWrite} onClose={onClose} onEdit={onEdit} />;
}

function Details({
  detail: d,
  canWrite,
  onClose,
  onEdit,
}: {
  detail: TradeApplicationDetail;
  canWrite: boolean;
  onClose: () => void;
  onEdit: () => void;
}) {
  const { t } = useTranslation();
  const title = purchase('detail.title');
  const documents = useApplicationDocuments('purchase', d);
  const nationality = useApplicationNationality('purchase', d.srvcAplyId);
  const openContract = useOpenDetail(CONTRACT_MENU);
  const refs = useRef<Record<string, HTMLElement | null>>({});
  const [override, setOverride] = useState<Record<string, boolean>>({});
  const [sub, setSub] = useState<'history' | 'view' | 'member' | 'request' | null>(null);

  const status = displayStatusOf(d);
  const current = currentStep(d) - 1;
  const stopped = status === 'DISCONTINUED';
  const accepted = status === 'ACCEPTED';
  const pending = status === 'PENDING_APPROVAL';
  const rejected = d.approvalStage === 'REJECTED';
  const complete = d.dcmntCmpltYn === 'Y' || current >= 2;
  const approval = approvalOf(d);
  const memberType = memberTypeText(d.mbrTypeCd);
  const channel = channelText(d.aplyPathCd);
  const statusLabel = status ? statusText(status) : '-';
  const priceLabel = purchase('desiredPurchasePrice');
  const priceText = moneyText(d.prpDsplPrc, d.crncCd);
  const running = d.activePurchaseCtrtCd && (d.activePurchaseCtrtNo || d.activePurchaseCtrtCd);

  const phaseOf = (index: number): Phase =>
    index > current ? 'disabled' : index < current || accepted ? 'completed' : 'current';
  const isOpen = (key: string, fallback: boolean) => override[key] ?? fallback;
  const toggle = (key: string, fallback: boolean) =>
    setOverride((prev) => ({ ...prev, [key]: !(prev[key] ?? fallback) }));
  const goTo = (key: string) => {
    setOverride((prev) => ({ ...prev, [key]: true }));
    window.setTimeout(() => refs.current[key]?.scrollIntoView({ behavior: 'smooth' }), 0);
  };

  const received = common('detail.stepStatus.received');
  const stepBadge = (index: number): StepBadge | null => {
    if (index > current) return null;
    if (stopped && index === current)
      return { color: 'red', text: common('detail.stepStatus.discontinued') };
    switch (index) {
      case 0:
        return { color: current === 0 ? 'orange' : 'green', text: received };
      case 1:
        return complete
          ? { color: 'green', text: received }
          : {
              color: 'orange',
              text: common('form.notReceivedCount', { count: documents.missing }),
            };
      case 2:
        if (accepted) return { color: 'green', text: common('detail.approvalStates.approved') };
        return approval ?? { color: 'gray', text: common('detail.approvalStates.notRequested') };
      default:
        return null;
    }
  };

  const keepRef = (key: string) => (el: HTMLElement | null) => {
    refs.current[key] = el;
  };

  const block = (index: 0 | 1 | 2 | 3, children: ReactNode, action?: ReactNode) => {
    const key = STEPS[index];
    const fallback = index === current;
    return (
      <Block
        blockRef={keepRef(key)}
        number={index + 1}
        title={common(`detail.steps.${key}`)}
        subtitle={common(`detail.blockSubtitles.${key}`)}
        phase={phaseOf(index)}
        disabled={index > current}
        open={isOpen(key, fallback)}
        action={action}
        onToggle={() => toggle(key, fallback)}
      >
        {children}
      </Block>
    );
  };

  const footer = (
    <DetailFooter
      canEdit={canWrite && isApplicationOpen(status)}
      onClose={onClose}
      onEdit={onEdit}
    />
  );
  const detailsOpen = current === 0 && !stopped;

  return (
    <>
      <Popup
        open
        width={1200}
        className={form.popup}
        title={title}
        onCancel={onClose}
        footer={footer}
      >
        <div className={form.content}>
          <div className={form.titleRow}>
            <h2>{title}</h2>
            <ActionButton
              intent="quaternary"
              appearance="outlined"
              onClick={() => setSub('history')}
            >
              {common('detail.viewHistory')}
            </ActionButton>
          </div>

          <Summary
            status={
              status && (
                <StatusBadge color={STATUSES[status][1]} variant="filled">
                  {statusLabel}
                </StatusBadge>
              )
            }
            channel={channel}
            cells={[
              { label: t('trade.common.applicationNo'), value: applicationNo(d) },
              { label: t('trade.common.applicant'), value: d.mbrNm, note: memberType },
              { label: priceLabel, value: d.prpDsplPrc == null ? undefined : priceText },
              {
                label: t('trade.application.board.applicationDate'),
                value: dmyText(d.srvcAplyDmy),
              },
              {
                label: t('trade.common.receiver'),
                value: d.rcptEmpNm,
                note: d.rcptDt
                  ? common('form.receivedOn', { date: dateText(d.rcptDt) })
                  : common('detail.notYetAccepted'),
              },
            ]}
          />

          {running && !accepted && !stopped && (
            <div className={styles.notice} role="alert">
              {t('trade.application.popup.purchaseRunning', { no: running })}
            </div>
          )}

          <ProgressStepper
            current={current}
            phaseOf={phaseOf}
            badgeOf={stepBadge}
            onSelect={goTo}
          />

          {block(
            0,
            <div className={form.table}>
              <div className={form.row}>
                <Field label={t('trade.common.applicationStatus')}>{statusLabel}</Field>
                <Field label={t('trade.common.applicationChannel')}>{channel}</Field>
              </div>
              {stopped && (
                <div className={form.row}>
                  <Field label={common('detail.discontinuationReason')}>
                    <div className={parts.pre}>{d.cnclRsnCn || '-'}</div>
                  </Field>
                </div>
              )}
            </div>,
          )}

          {block(
            1,
            <div className={form.table}>
              <div className={form.row}>
                <Field label={common('form.receivedDocuments')}>
                  <DocumentChecklist documents={documents} disabled />
                </Field>
              </div>
              {!complete && d.msngDcmntCn && (
                <div className={form.row}>
                  <Field label={common('form.supplementRequest')}>
                    <div className={parts.pre}>{d.msngDcmntCn}</div>
                  </Field>
                </div>
              )}
            </div>,
          )}

          {block(
            2,
            <div className={form.table}>
              <div className={form.row}>
                <Field label={common('detail.staffInCharge')}>{d.tkcgEmpNm || '-'}</Field>
                <Field label={common('detail.approver')}>{d.approverEmpNm || '-'}</Field>
              </div>
              <div className={form.row}>
                <Field label={common('detail.approvalStatus')}>
                  {approval ? (
                    <div>
                      <StatusBadge color={approval.color}>{approval.text}</StatusBadge>
                    </div>
                  ) : (
                    '-'
                  )}
                </Field>
                <Field label={t('trade.common.approvalDate')}>{dateText(d.aprvDt)}</Field>
              </div>
              {rejected && (
                <div className={form.row}>
                  <Field label={common('detail.rejectionReason')}>{d.rjctRsnCn || '-'}</Field>
                </div>
              )}
            </div>,
            canWrite && !stopped && !accepted && (current === 2 || rejected) && (
              <ActionButton
                intent="quaternary"
                appearance="outlined"
                disabled={pending || !d.availableActions?.includes('REQUEST_APPROVAL')}
                onClick={() => setSub('request')}
              >
                {common('detail.requestApproval')}
              </ActionButton>
            ),
          )}

          {block(
            3,
            <div className={form.table}>
              <div className={form.row}>
                <Field label={common('detail.contractNo')}>
                  {!d.srvcCtrtCd ? (
                    d.srvcCtrtNo || common('detail.noContract')
                  ) : openContract ? (
                    <div>
                      <button
                        type="button"
                        className={parts.link}
                        onClick={() => openContract(d.srvcCtrtCd!)}
                      >
                        {d.srvcCtrtNo || d.srvcCtrtCd}
                      </button>
                    </div>
                  ) : (
                    d.srvcCtrtNo || d.srvcCtrtCd
                  )}
                </Field>
              </div>
            </div>,
          )}

          <Block
            blockRef={keepRef(DETAILS)}
            phase="next"
            title={targetText('title')}
            open={isOpen(DETAILS, detailsOpen)}
            onToggle={() => toggle(DETAILS, detailsOpen)}
            action={
              <ActionButton
                intent="quaternary"
                appearance="outlined"
                onClick={() => setSub('view')}
              >
                {targetText('viewApplication')}
              </ActionButton>
            }
          >
            <section>
              <h4>{targetText('applicantInformation')}</h4>
              <div className={form.table}>
                <div className={form.row}>
                  <Field label={targetText('name')}>{d.mbrNm || '-'}</Field>
                  <Field label={t('trade.common.memberCode')}>
                    <div>
                      {d.mbrNo ? (
                        <button
                          type="button"
                          className={parts.link}
                          onClick={() => setSub('member')}
                        >
                          {d.mbrNo}
                        </button>
                      ) : (
                        '-'
                      )}{' '}
                      <span className={form.sub}>{memberType}</span>
                    </div>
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
              <LinkedTargets npls={d.npls} lot={d.lot} linkDebtor />
            </section>
            <section>
              <h4>{purchase('form.purchaseInformation')}</h4>
              <div className={form.table}>
                <div className={form.row}>
                  <Field
                    label={
                      isLotApplication(d)
                        ? targetText('askingPriceLot')
                        : t('trade.common.askingPrice')
                    }
                  >
                    {moneyText(d.askPrc, d.askCrncCd || d.crncCd)}
                  </Field>
                </div>
                <div className={form.row}>
                  <Field label={priceLabel}>{priceText}</Field>
                </div>
                <div className={form.row}>
                  <Field label={targetText('estimatedFee')}>
                    <span>{feeAmountText(d.feeEstimate)}</span>
                    <span className={styles.feeNote}>ⓘ {targetText('feeNote')}</span>
                  </Field>
                </div>
              </div>
            </section>
          </Block>
        </div>
      </Popup>

      {sub === 'history' && (
        <ApplicationHistory kind="purchase" detail={d} onClose={() => setSub(null)} />
      )}
      {sub === 'view' && <ViewPurchaseApplication detail={d} onClose={() => setSub(null)} />}
      {sub === 'member' && d.mbrNo && (
        <MemberDetailModal
          visible
          member={memberItemFor(d.mbrNo, d.mbrNm)}
          onClose={() => setSub(null)}
        />
      )}
      {sub === 'request' && (
        <PurchaseApproval
          id={d.srvcAplyId}
          running={running || undefined}
          onClose={() => setSub(null)}
          onSent={() => setSub(null)}
        />
      )}
    </>
  );
}
