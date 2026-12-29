import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import ActionButton from '@/components/common/actions/ActionButton';
import StatusBadge from '@/components/common/badge/StatusBadge';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import Popup from '@/components/common/popup/Popup';
import DataTable from '@/components/common/table/DataTable';
import { useOpenDetail } from '@/hooks/use-detail-handoff';
import { applicationNo } from '@/api/trade/trade-api';
import type { TradeApplicationDetail } from '@/api/trade/trade-api';
import MemberDetailModal from '@/features/member/member-list/MemberDetailModal';
import { memberItemFor } from '@/features/member/member-list/use-members';
import { formatMoney } from '@/features/npl/npl-management/npl-utils';
import ApplicationContact from '../_shared/ApplicationContact';
import {
  CollapsibleBlock as Block,
  DocumentChecklist,
  Field,
  ProgressStepper,
  Summary,
} from '../_shared/ApplicationFields';
import type { Phase, StepBadge } from '../_shared/ApplicationFields';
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
  memberTypeText,
  moneyText,
  statusText,
  targetText,
} from '../_shared/application-display';
import ApplicationHistory from '../_shared/ApplicationHistory';
import { STATUSES } from '../_shared/application-filters';
import { useMemberLookup } from '../_shared/use-trade-application-form';
import { useTradeApplication } from '../_shared/use-trade-applications';
import ApplicationFormPopup from './ApplicationFormPopup';
import SaleApprovalRequest from './SaleApprovalRequest';
import { isRequiredDocument, saleDocuments } from './sale-application-form';
import { canEditApplication, computeSaleInfo, formatRate } from './sale-application-utils';
import form from '../_shared/application-form.module.scss';
import parts from '../_shared/application-parts.module.scss';

// Debt Sale Brokerage Application Details (VPA050102P02, Figma 5029:155025 and one frame per status up to
// 5029:159028). Read only: [Edit] hands over to Register/Edit (VPA050102P01), where documents are checked.

/** Debt Sale Brokerage Contract Management: the contract created on acceptance opens there. */
const CONTRACT_MENU = 'A05020200';
const DETAILS = 'details';

interface SaleRow {
  code: string;
  name?: string;
  principal?: number;
  currency?: string;
}

export interface SaleApplicationDetailPopupProps {
  srvcAplyId: string;
  canWrite: boolean;
  onClose: () => void;
  /** [Edit]: switch to Register/Edit (VPA050102P01). */
  onEdit: (detail: TradeApplicationDetail) => void;
}

export default function SaleApplicationDetailPopup({
  srvcAplyId,
  ...props
}: SaleApplicationDetailPopupProps) {
  const { t } = useTranslation();
  const { data, isFetching, isError } = useTradeApplication('sale', srvcAplyId);
  const detail = data && data.srvcAplyId === srvcAplyId ? data : undefined;

  if (!detail) {
    return (
      <Popup
        open
        width={1200}
        title={common('detail.title')}
        onCancel={props.onClose}
        cancelText={t('messages.dialog.close')}
      >
        <LoadingSpinner spinning={isFetching}>
          <div style={{ minHeight: 240 }}>{isError ? t('messages.trade.loadFailed') : null}</div>
        </LoadingSpinner>
      </Popup>
    );
  }
  return <Details key={srvcAplyId} detail={detail} {...props} />;
}

function Details({
  detail: d,
  canWrite,
  onClose,
  onEdit,
}: Omit<SaleApplicationDetailPopupProps, 'srvcAplyId'> & { detail: TradeApplicationDetail }) {
  const { t } = useTranslation();
  const title = common('detail.title');
  const { data: member } = useMemberLookup(d.mbrNo ?? null);
  const openContract = useOpenDetail(CONTRACT_MENU);
  const refs = useRef<Record<string, HTMLElement | null>>({});
  const [override, setOverride] = useState<Record<string, boolean>>({});
  const [sub, setSub] = useState<'history' | 'form' | 'member' | 'request' | null>(null);

  // ── Status and steps ────────────────────────────────────────────────────────
  const status = displayStatusOf(d);
  const current = currentStep(d) - 1;
  const stopped = status === 'DISCONTINUED';
  const accepted = status === 'ACCEPTED';
  const pending = status === 'PENDING_APPROVAL';
  const supplementRequired = status === 'ADDITIONAL_INFO_REQUIRED';
  const rejected = d.approvalStage === 'REJECTED';
  const complete = d.dcmntCmpltYn === 'Y' || current >= 2;
  const approvalSource = accepted ? { ...d, approvalStage: 'APPROVED' as const } : d;
  const approval = approvalOf(approvalSource);
  const approverStep = d.steps?.find((step) => step.stpNm === '1ST_ATRZ');
  // The request is the step before the approver's, as Approval Management reads it.
  const requestedAt = d.steps?.find(
    (step) => step.stpNo === (approverStep?.stpNo ?? 0) - 1,
  )?.processedAt;
  const decidedAt =
    d.aprvDt ??
    (approverStep?.status === 'APPROVED' || approverStep?.status === 'REJECTED'
      ? approverStep.processedAt
      : undefined);
  const approvalDate = !pending
    ? dateText(decidedAt)
    : requestedAt
      ? common('detail.requestedOn', { date: dateText(requestedAt) })
      : '-';
  const notRequested = common('detail.approvalStates.notRequested');
  const statusLabel = status ? statusText(status) : '-';
  const channel = channelText(d.aplyPathCd);
  const memberType = memberTypeText(member?.mbrTypeCd ?? d.mbrTypeCd);
  const applicant = member?.orgnzNm || d.mbrNm || member?.mbrNm || '';

  // ── Target and sale information: one row per application (its NPL or its LOT) ─
  const npls = d.npls ?? [];
  const isLot = d.bndLotYn === 'Y' || !!d.bndLotId;
  const lot = isLot
    ? (d.lot ?? {
        bndLotId: d.bndLotId,
        bndLotNm: d.bndLotNm,
        nplCnt: npls.length,
        prnBlncSum:
          npls.length > 0 && npls.every((npl) => npl.prnBlnc != null)
            ? npls.reduce((sum, npl) => sum + (npl.prnBlnc ?? 0), 0)
            : undefined,
        crncCd: npls[0]?.crncCd,
      })
    : undefined;
  const saleRow: SaleRow | undefined = lot
    ? {
        code: lot.bndLotNo || lot.bndLotId || '-',
        name: lot.bndLotNm,
        principal: lot.prnBlncSum,
        currency: lot.crncCd,
      }
    : npls[0] && {
        code: npls[0].bndCd || '-',
        name: npls[0].bndNm,
        principal: npls[0].prnBlnc,
        currency: npls[0].crncCd,
      };
  // A discount only makes sense between amounts of one currency.
  const principal =
    !saleRow?.currency || saleRow.currency === d.crncCd ? saleRow?.principal : undefined;
  const sale = computeSaleInfo(
    principal === undefined ? [] : [{ prnBlnc: principal }],
    d.prpDsplPrc,
  );
  const saleColumns: TableColumnsType<SaleRow> = [
    {
      title: isLot ? targetText('lotCode') : t('trade.common.nplCode'),
      dataIndex: 'code',
      width: 170,
    },
    {
      title: isLot ? targetText('lotName') : t('trade.common.nplName'),
      dataIndex: 'name',
      width: 230,
      render: (v?: string) => v || '-',
    },
    {
      title: targetText('outstandingPrincipal'),
      key: 'principal',
      width: 240,
      align: 'right',
      render: (_v, row) => formatMoney(row.principal, row.currency),
    },
    {
      title: isLot ? targetText('askingPriceLot') : t('trade.common.askingPrice'),
      key: 'price',
      width: 326,
      align: 'right',
      render: () => formatMoney(d.prpDsplPrc, d.crncCd),
    },
    {
      title: targetText('discountRate'),
      key: 'rate',
      width: 170,
      align: 'right',
      render: () => formatRate(sale.discountRate),
    },
  ];

  // ── Received documents ──────────────────────────────────────────────────────
  const documents = saleDocuments(
    d.documents,
    npls.some((npl) => (npl.collaterals?.length ?? npl.cltrAstCnt ?? 0) > 0),
  );
  const received = new Set(documents.filter((doc) => doc.rcvYn === 'Y').map((doc) => doc.docTypCd));
  const checklist = {
    types: documents.map((doc) => ({ docTypCd: doc.docTypCd, label: doc.docTypNm ?? '' })),
    received,
    toggle: () => {},
  };
  const missing = documents.filter(
    (doc) => isRequiredDocument(doc) && !received.has(doc.docTypCd),
  ).length;

  // ── Blocks ──────────────────────────────────────────────────────────────────
  const phaseOf = (index: number): Phase => {
    if (index > current) return 'disabled';
    if (stopped && index === current) return 'stopped';
    return index < current || accepted ? 'completed' : 'current';
  };
  const isOpen = (key: string, fallback: boolean) => override[key] ?? fallback;
  const toggle = (key: string, fallback: boolean) =>
    setOverride((prev) => ({ ...prev, [key]: !(prev[key] ?? fallback) }));
  const goTo = (key: string) => {
    setOverride((prev) => ({ ...prev, [key]: true }));
    window.setTimeout(() => refs.current[key]?.scrollIntoView({ behavior: 'smooth' }), 0);
  };

  const receivedText = common('detail.stepStatus.received');
  const stepBadge = (index: number): StepBadge | null => {
    if (index > current) return null;
    if (stopped && index === current)
      return { color: 'red', variant: 'filled', text: common('detail.stepStatus.discontinued') };
    switch (index) {
      case 0:
        return { color: current === 0 ? 'orange' : 'green', text: receivedText };
      case 1:
        return complete
          ? { color: 'green', text: receivedText }
          : { color: 'orange', text: common('form.notReceivedCount', { count: missing }) };
      case 2:
        // The card names the state only; the block shows its round too.
        return (
          approvalOf({ ...approvalSource, atrzRound: undefined }) ?? {
            color: 'gray',
            text: notRequested,
          }
        );
      default:
        return { color: 'green', text: common('detail.stepStatus.created') };
    }
  };

  const keepRef = (key: string) => (el: HTMLElement | null) => {
    refs.current[key] = el;
  };

  const block = (index: 0 | 1 | 2 | 3, children: ReactNode, action?: ReactNode) => {
    const key = STEPS[index];
    // Discontinued: the first block carries the reason, so it is the one open at first.
    const fallback = index === (stopped ? 0 : current);
    return (
      <Block
        blockRef={keepRef(key)}
        number={index + 1}
        title={common(`detail.steps.${key}`)}
        subtitle={common(`detail.blockSubtitles.${key}`)}
        phase={phaseOf(index)}
        badge={
          stopped &&
          index === current && (
            <StatusBadge color="red" variant="filled">
              {common('detail.stepStatus.discontinued')}
            </StatusBadge>
          )
        }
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
    <div className={parts.footer}>
      <ActionButton intent="primary" appearance="outlined" onClick={onClose}>
        {t('messages.dialog.close')}
      </ActionButton>
      {canWrite && canEditApplication(d) && (
        <ActionButton intent="primary" appearance="filled" onClick={() => onEdit(d)}>
          {t('common.edit')}
        </ActionButton>
      )}
    </div>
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
        <span hidden data-record-key={d.srvcAplyId} />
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
              { label: t('trade.common.applicant'), value: applicant, note: memberType },
              {
                label: t('trade.common.askingPrice'),
                value: moneyText(d.prpDsplPrc, d.crncCd),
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
              <div className={form.row}>
                <Field label={common('detail.contractType')}>
                  {common(
                    `detail.contractTypes.${d.ctrtKndCd === 'BASE_ANX' ? 'BASE_ANX' : 'MDT'}`,
                  )}
                </Field>
                {d.ctrtKndCd === 'BASE_ANX' && (
                  <Field label={common('detail.masterAgreementNo')}>
                    {d.baseCtrtNo || d.baseCtrtCd || '-'}
                  </Field>
                )}
              </div>
              {stopped && (
                <div className={form.row}>
                  <Field label={common('detail.discontinuationReason')}>
                    <div className={`${parts.pre} ${form.danger}`}>{d.cnclRsnCn || '-'}</div>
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
                  <div className={form.viewOnly}>
                    <DocumentChecklist documents={checklist} disabled />
                  </div>
                </Field>
              </div>
              {supplementRequired && (
                <div className={form.row}>
                  <Field label={common('form.supplementRequest')}>
                    <div className={parts.pre}>{d.msngDcmntCn || '-'}</div>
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
                <Field label={common('detail.approver')}>
                  {d.approverEmpNm || approverStep?.empNm || '-'}
                </Field>
              </div>
              <div className={form.row}>
                <Field label={common('detail.approvalStatus')}>
                  {approval?.text ?? (current === 2 && !stopped ? notRequested : '-')}
                </Field>
                <Field label={t('trade.common.approvalDate')}>{approvalDate}</Field>
              </div>
              {rejected && (
                <div className={form.row}>
                  <Field label={common('detail.rejectionReason')}>
                    <div className={`${parts.pre} ${form.danger}`}>
                      {d.rjctRsnCn || approverStep?.comment || '-'}
                    </div>
                  </Field>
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
                <Field label={common('detail.createdContract')}>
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
                onClick={() => setSub('form')}
              >
                {targetText('viewApplication')}
              </ActionButton>
            }
          >
            <section>
              <h4>{targetText('applicantInformation')}</h4>
              <div className={form.table}>
                <div className={form.row}>
                  <Field label={targetText('name')}>{applicant || '-'}</Field>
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
                {d.telNo || d.mctpvCd || d.adrDtl ? (
                  <ApplicationContact detail={d} />
                ) : (
                  // Nothing was entered for the application itself: the member's own contact.
                  <div className={form.row}>
                    <Field label={targetText('phone')}>{member?.telno || '-'}</Field>
                    <Field label={targetText('address')}>
                      {[member?.daddr, member?.distNm, member?.mctpvNm]
                        .filter(Boolean)
                        .join(', ') || '-'}
                    </Field>
                  </div>
                )}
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
              <LinkedTargets npls={npls} lot={lot} linkDebtor />
            </section>
            <section className="table-empty-plain">
              <h4>{targetText('saleInformation')}</h4>
              <DataTable<SaleRow>
                className={form.saleTable}
                rowKey="code"
                columns={saleColumns}
                dataSource={saleRow ? [saleRow] : []}
                pagination={false}
                locale={{ emptyText: targetText('noLinkedNpls') }}
              />
              <div className={`${form.table} ${form.feeTable}`}>
                <div className={form.row}>
                  <Field label={targetText('estimatedFee')}>
                    <span>
                      {d.feeEstimate
                        ? feeAmountText(d.feeEstimate)
                        : moneyText(sale.estimatedFee, d.crncCd)}
                    </span>
                    <span className={form.feeNote}>ⓘ {targetText('feeNote')}</span>
                  </Field>
                </div>
              </div>
            </section>
          </Block>
        </div>
      </Popup>

      {sub === 'history' && (
        <ApplicationHistory kind="sale" detail={d} onClose={() => setSub(null)} />
      )}
      {sub === 'form' && (
        <ApplicationFormPopup srvcAplyId={d.srvcAplyId} onClose={() => setSub(null)} />
      )}
      {sub === 'member' && d.mbrNo && (
        <MemberDetailModal
          visible
          member={memberItemFor(d.mbrNo, d.mbrNm)}
          onClose={() => setSub(null)}
        />
      )}
      {sub === 'request' && (
        <SaleApprovalRequest detail={d} onClose={() => setSub(null)} onSent={() => setSub(null)} />
      )}
    </>
  );
}
