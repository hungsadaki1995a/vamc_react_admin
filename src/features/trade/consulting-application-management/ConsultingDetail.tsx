import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { DownOutlined, UpOutlined } from '@ant-design/icons';
import ActionButton from '@/components/common/actions/ActionButton';
import StatusBadge from '@/components/common/badge/StatusBadge';
import type { StatusBadgeColor } from '@/components/common/badge/StatusBadge';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import Popup from '@/components/common/popup/Popup';
import AppCheckbox from '@/components/inputs/AppCheckbox';
import { useOpenDetail } from '@/hooks/use-detail-handoff';
import { applicationNo } from '@/api/trade/trade-api';
import MemberDetailModal from '@/features/member/member-list/MemberDetailModal';
import { memberItemFor } from '@/features/member/member-list/use-members';
import { useTradeApplication } from '../_shared/use-trade-applications';
import ConsultingApproval from './ConsultingApproval';
import ConsultingContact from './ConsultingContact';
import { Field, StepCircle, Summary } from './ConsultingFields';
import type { Phase } from './ConsultingFields';
import ConsultingHistory from './ConsultingHistory';
import { ConsultingTargets } from './ConsultingTargets';
import ViewConsultingApplication from './ViewConsultingApplication';
import {
  STEPS,
  approvalOf,
  channelText,
  common,
  consulting,
  currentStep,
  dateText,
  displayStatusOf,
  dmyText,
  feeText,
  itemName,
  memberTypeText,
  statusText,
  typeText,
} from './consulting-display';
import { STATUSES } from './filters';
import { useConsultingDocuments } from './use-consulting-documents';
import form from '../sale-application-management/sale-application-form.module.scss';
import styles from './consulting.module.scss';

// Consulting Application Details (VPA050103P02, Figma 5029:163233, policies 5029:163850). Read only: [Edit] hands
// over to Register/Edit (VPA050103P01).

const CONTRACT_MENU = 'A05020300';
const DETAILS = 'details';

/** A block that opens and closes; `disabled` = not reached yet. */
function Block({
  phase,
  number,
  title,
  subtitle,
  open,
  disabled,
  action,
  onToggle,
  blockRef,
  children,
}: {
  phase: Phase;
  number?: number;
  title: string;
  subtitle?: string;
  open: boolean;
  disabled?: boolean;
  action?: ReactNode;
  onToggle: () => void;
  blockRef: (el: HTMLElement | null) => void;
  children?: ReactNode;
}) {
  const shown = open && !disabled;
  return (
    <div className={styles.collapsible} ref={blockRef}>
      <div className={form.blockTitle} data-phase={phase}>
        {number !== undefined && <StepCircle phase={phase} number={number} />}
        <h3>{title}</h3>
        {subtitle && <span className={form.subtitle}>{subtitle}</span>}
        <span className={styles.blockEnd}>
          {action}
          {!disabled && (
            <button
              type="button"
              className={styles.chevron}
              aria-label={title}
              aria-expanded={shown}
              onClick={onToggle}
            >
              {shown ? <UpOutlined /> : <DownOutlined />}
            </button>
          )}
        </span>
      </div>
      {shown && children}
    </div>
  );
}

export default function ConsultingDetail({
  id,
  canWrite,
  onClose,
  onEdit,
}: {
  id: string;
  canWrite: boolean;
  onClose: () => void;
  onEdit: () => void;
}) {
  const { t } = useTranslation();
  const { data, isFetching, isError } = useTradeApplication('consulting', id);
  const d = data && data.srvcAplyId === id ? data : undefined;
  const title = consulting('detail.title');

  if (!d) {
    return (
      <Popup
        open
        width={1200}
        title={title}
        onCancel={onClose}
        cancelText={t('messages.dialog.close')}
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
  detail: NonNullable<ReturnType<typeof useTradeApplication>['data']>;
  canWrite: boolean;
  onClose: () => void;
  onEdit: () => void;
}) {
  const { t } = useTranslation();
  const title = consulting('detail.title');
  const documents = useConsultingDocuments(d);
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
  const item = d.feeArtclNm ? itemName(d.feeArtclNm) : '';
  const statusLabel = status ? statusText(status) : '-';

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
  const stepBadge = (index: number): { color: StatusBadgeColor; text: string } | null => {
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
    <div className={styles.footer}>
      <ActionButton intent="primary" appearance="outlined" onClick={onClose}>
        {t('messages.dialog.close')}
      </ActionButton>
      {canWrite && !pending && !accepted && !stopped && (
        <ActionButton intent="primary" appearance="filled" onClick={onEdit}>
          {t('common.edit')}
        </ActionButton>
      )}
    </div>
  );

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
              {
                label: t('trade.common.consultingType'),
                value: typeText(d.cnsltTyCd, d.cnsltTyNm),
                note: item,
              },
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

          <ol className={form.stepper}>
            {STEPS.map((step, index) => {
              const badge = stepBadge(index);
              return (
                <li key={step} data-phase={phaseOf(index)}>
                  <button
                    type="button"
                    className={styles.stepButton}
                    disabled={index > current}
                    aria-current={index === current ? 'step' : undefined}
                    onClick={() => goTo(step)}
                  >
                    <span className={form.stepHead}>
                      <StepCircle phase={phaseOf(index)} number={index + 1} />
                      <strong>{common(`detail.steps.${step}`)}</strong>
                    </span>
                    <span className={form.stepDoc}>
                      <span>{common(`detail.stepDocs.${step}`)}</span>
                      {badge && <StatusBadge color={badge.color}>{badge.text}</StatusBadge>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          {block(
            0,
            <div className={form.table}>
              <div className={form.row}>
                <Field label={t('trade.common.applicationStatus')}>{statusLabel}</Field>
                <Field label={t('trade.common.consultingType')}>
                  {typeText(d.cnsltTyCd, d.cnsltTyNm)}
                </Field>
              </div>
              <div className={form.row}>
                <Field label={t('trade.common.applicationChannel')}>{channel}</Field>
              </div>
              <div className={form.row}>
                <Field label={consulting('form.linkedInquiry')}>{d.srcInqryPstNo || '-'}</Field>
              </div>
              {stopped && (
                <div className={form.row}>
                  <Field label={common('detail.discontinuationReason')}>
                    <div className={styles.pre}>{d.cnclRsnCn || '-'}</div>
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
                  <div className={form.documents}>
                    {documents.types.map((doc) => (
                      <AppCheckbox
                        key={doc.docTypCd}
                        disabled
                        checked={documents.received.has(doc.docTypCd)}
                      >
                        {doc.label}
                      </AppCheckbox>
                    ))}
                  </div>
                </Field>
              </div>
              {!complete && d.msngDcmntCn && (
                <div className={form.row}>
                  <Field label={common('form.supplementRequest')}>
                    <div className={styles.pre}>{d.msngDcmntCn}</div>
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
                        className={styles.link}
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
            title={common('detail.details.title')}
            open={isOpen(DETAILS, current === 0 && !stopped)}
            onToggle={() => toggle(DETAILS, current === 0 && !stopped)}
            action={
              <ActionButton
                intent="quaternary"
                appearance="outlined"
                onClick={() => setSub('view')}
              >
                {common('detail.details.viewApplication')}
              </ActionButton>
            }
          >
            <section>
              <h4>{common('detail.details.applicantInformation')}</h4>
              <div className={form.table}>
                <div className={form.row}>
                  <Field label={common('detail.details.name')}>{d.mbrNm || '-'}</Field>
                  <Field label={t('trade.common.memberCode')}>
                    <div>
                      {d.mbrNo ? (
                        <button
                          type="button"
                          className={styles.link}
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
                <ConsultingContact detail={d} />
              </div>
            </section>
            <section>
              <h4>{common('detail.details.otherInformation')}</h4>
              <div className={form.table}>
                <div className={form.row}>
                  <Field label={t('trade.common.currency')}>{d.crncCd || '-'}</Field>
                </div>
              </div>
            </section>
            <section>
              <h4>{common('detail.details.targetNpls')}</h4>
              <ConsultingTargets npls={d.npls} lot={d.lot} collaterals={d.collaterals} />
            </section>
            <section>
              <h4>{consulting('form.purposeSection')}</h4>
              <div className={form.table}>
                <div className={form.row}>
                  <Field label={consulting('form.item')}>{item || '-'}</Field>
                </div>
                <div className={form.row}>
                  <Field label={common('detail.details.estimatedFee')}>
                    {feeText(d.feeEstimate)}
                  </Field>
                </div>
                <div className={form.row}>
                  <Field label={consulting('form.purposeSection')}>
                    <div className={styles.pre}>{d.cnsltDmndPrpsCn || '-'}</div>
                  </Field>
                </div>
              </div>
            </section>
          </Block>
        </div>
      </Popup>

      {sub === 'history' && <ConsultingHistory id={d.srvcAplyId} onClose={() => setSub(null)} />}
      {sub === 'view' && <ViewConsultingApplication detail={d} onClose={() => setSub(null)} />}
      {sub === 'member' && d.mbrNo && (
        <MemberDetailModal
          visible
          member={memberItemFor(d.mbrNo, d.mbrNm)}
          onClose={() => setSub(null)}
        />
      )}
      {sub === 'request' && (
        <ConsultingApproval
          id={d.srvcAplyId}
          onClose={() => setSub(null)}
          onSent={() => setSub(null)}
        />
      )}
    </>
  );
}
