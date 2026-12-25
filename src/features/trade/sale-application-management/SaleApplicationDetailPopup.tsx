import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import { DownOutlined, UpOutlined } from '@ant-design/icons';
import ActionButton from '@/components/common/actions/ActionButton';
import StatusBadge from '@/components/common/badge/StatusBadge';
import type { StatusBadgeColor } from '@/components/common/badge/StatusBadge';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import Popup from '@/components/common/popup/Popup';
import DataTable from '@/components/common/table/DataTable';
import AppCheckbox from '@/components/inputs/AppCheckbox';
import { useNotify } from '@/hooks/use-notify';
import { useOpenDetail } from '@/hooks/use-detail-handoff';
import { applicationNo, tradeProcessCode } from '@/api/trade/trade-api';
import type { TradeApplicationDetail, TradeCollateral, TradeNpl } from '@/api/trade/trade-api';
import ApprovalRequestPopup from '@/features/approval/_shared/ApprovalRequestPopup';
import MemberDetailModal from '@/features/member/member-list/MemberDetailModal';
import { memberItemFor } from '@/features/member/member-list/use-members';
import { COLLATERAL_MENU, NPL_MENU, formatMoney } from '@/features/npl/npl-management/npl-utils';
import { codeLabel } from '@/lib/i18n/code-label';
import { useMemberLookup } from '../_shared/use-trade-application-form';
import {
  useRequestTradeApplicationApproval,
  useTradeApplication,
} from '../_shared/use-trade-applications';
import ApplicationFormPopup from './ApplicationFormPopup';
import SaleApplicationHistoryPopup from './SaleApplicationHistoryPopup';
import {
  canEditApplication,
  computeSaleInfo,
  deriveSaleStatus,
  deriveStepState,
  formatDateDash,
  formatRate,
} from './sale-application-utils';
import type { SaleStepIndex } from './sale-application-utils';
import styles from './sale-application-detail.module.scss';

// Debt Sale Brokerage Application Details (VPA050102P02, Figma 5029:156412 single NPL / 5029:156783 LOT /
// 5029:156998 collapse). Read only: [Edit] hands over to Register/Edit (VPA050102P01). Customer-facing values the API
// does not return yet (debtor, branch, overdue interest, appraised value, legal status, phone, address) show "-".

const STEP_KEYS = ['receipt', 'documentCheck', 'acceptanceApproval', 'accepted'] as const;
type StepKey = (typeof STEP_KEYS)[number];
const DETAILS_KEY = 'details';
const RECEIPT_PROCESS = tradeProcessCode('sale', 'RCPT');

const money = (value?: number, currency?: string) =>
  value === undefined ? '-' : `${formatMoney(value, currency)}${currency ? ` ${currency}` : ''}`;

type ApprovalKey = 'notRequested' | 'inApproval' | 'rejected' | 'approved';

function approvalKeyOf(detail: TradeApplicationDetail): ApprovalKey {
  if (detail.srvcPrcsSttsCd === 'CMPL') return 'approved';
  if (detail.approvalStage === 'IN_APPROVAL') return 'inApproval';
  if (detail.approvalStage === 'REJECTED') return 'rejected';
  return 'notRequested';
}

const APPROVAL_COLORS: Record<ApprovalKey, StatusBadgeColor> = {
  notRequested: 'gray',
  inApproval: 'gray',
  rejected: 'red',
  approved: 'green',
};

type Phase = 'completed' | 'current' | 'next' | 'stopped';

function Block({
  id,
  number,
  title,
  subtitle,
  phase,
  open,
  action,
  onToggle,
  children,
  refs,
}: {
  id: string;
  number?: number;
  title: string;
  subtitle?: string;
  phase: Phase;
  open: boolean;
  action?: ReactNode;
  onToggle: () => void;
  children: ReactNode;
  refs: React.RefObject<Record<string, HTMLElement | null>>;
}) {
  const disabled = phase === 'next';
  return (
    <section
      ref={(el) => {
        refs.current[id] = el;
      }}
      className={styles.block}
      data-phase={phase}
    >
      <div className={styles.blockHeader}>
        <button
          type="button"
          className={styles.blockToggle}
          disabled={disabled}
          aria-expanded={open && !disabled}
          onClick={onToggle}
        >
          {number !== undefined && <span className={styles.stepCircle}>{number}</span>}
          <span className={styles.blockTitle}>{title}</span>
          {subtitle && <span className={styles.blockSubtitle}>{subtitle}</span>}
        </button>
        <span className={styles.blockSpacer} />
        {action}
        {!disabled && (
          <button type="button" className={styles.chevron} aria-label={title} onClick={onToggle}>
            {open ? <UpOutlined /> : <DownOutlined />}
          </button>
        )}
      </div>
      {open && !disabled && <div className={styles.blockBody}>{children}</div>}
    </section>
  );
}

function Field({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <>
      <div className={styles.fieldLabel}>{label}</div>
      <div className={`${styles.fieldValue} ${wide ? styles.wide : ''}`}>{children ?? '-'}</div>
    </>
  );
}

interface SaleRow {
  key: string;
  lot: boolean;
  code: string;
  name: string;
  principal?: number;
  price?: number;
  rate?: number;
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
  canWrite,
  onClose,
  onEdit,
}: SaleApplicationDetailPopupProps) {
  const { t } = useTranslation();
  const { toast } = useNotify();
  const { data, isFetching, isError } = useTradeApplication('sale', srvcAplyId);
  const detail = data && data.srvcAplyId === srvcAplyId ? data : undefined;
  const { data: member } = useMemberLookup(detail?.mbrNo ?? null);
  const requestApproval = useRequestTradeApplicationApproval();
  const openNpl = useOpenDetail(NPL_MENU);
  const openCollateral = useOpenDetail(COLLATERAL_MENU);
  const blockRefs = useRef<Record<string, HTMLElement | null>>({});

  const [override, setOverride] = useState<Record<string, boolean>>({});
  const [sub, setSub] = useState<'history' | 'form' | 'member' | 'request' | null>(null);

  const title = t('trade.saleApplication.detail.title');

  if (!detail) {
    return (
      <Popup open width={1200} title={title} onCancel={onClose} footer={null}>
        <LoadingSpinner spinning={isFetching}>
          <div className={styles.loading}>{isError ? t('messages.api.requestFailed') : null}</div>
        </LoadingSpinner>
      </Popup>
    );
  }

  const tt = (key: string, options?: Record<string, unknown>) =>
    (t as unknown as (key: string, options?: Record<string, unknown>) => string)(
      `trade.saleApplication.detail.${key}`,
      options,
    );

  const { current, stopped } = deriveStepState(detail);
  const status = deriveSaleStatus(detail);
  const accepted = detail.srvcPrcsSttsCd === 'CMPL';
  const phaseOf = (index: number): Phase =>
    index > current
      ? 'next'
      : index === current
        ? stopped
          ? 'stopped'
          : accepted && index === 3
            ? 'completed'
            : 'current'
        : 'completed';

  const isOpen = (key: string, fallback: boolean) => override[key] ?? fallback;
  const toggle = (key: string, fallback: boolean) =>
    setOverride((prev) => ({ ...prev, [key]: !(prev[key] ?? fallback) }));
  const stepDefaultOpen = (index: number) => index === current;
  const detailsDefaultOpen = current === 0 && !stopped;

  const goTo = (index: SaleStepIndex) => {
    if (index > current) return;
    setOverride((prev) => ({ ...prev, [STEP_KEYS[index]]: true }));
    window.setTimeout(
      () => blockRefs.current[STEP_KEYS[index]]?.scrollIntoView({ behavior: 'smooth' }),
      0,
    );
  };

  const currency = detail.crncCd;
  const isLot = detail.bndLotYn === 'Y' || !!detail.bndLotId;
  const npls = detail.npls ?? [];
  const collateralCount = npls.reduce((sum, npl) => sum + (npl.collaterals?.length ?? 0), 0);
  const sale = computeSaleInfo(npls, detail.prpDsplPrc);
  const approvalKey = approvalKeyOf(detail);
  const approverStep = detail.steps?.find((s) => s.stpNm === '1ST_ATRZ');
  const memberType = member?.mbrTypeCd ?? detail.mbrTypeCd;
  const memberTypeText = memberType ? tt(`memberTypes.${memberType}`) : '';
  const applicantName = member?.orgnzNm || member?.mbrNm || detail.mbrNm || '-';
  const actions = new Set(detail.availableActions ?? []);
  const canRequest = canWrite && detail.srvcPrcsSttsCd === 'DCOK';

  const documents = detail.documents ?? [];
  const docsComplete = detail.dcmntCmpltYn === 'Y';

  const stepCards: {
    key: StepKey;
    doc: string;
    statusText?: string;
    statusColor?: StatusBadgeColor;
  }[] = [
    {
      key: 'receipt',
      doc: tt('stepDocs.receipt'),
      statusText: tt('stepStatus.received'),
      statusColor: 'gray',
    },
    {
      key: 'documentCheck',
      doc: tt('stepDocs.documentCheck'),
      ...(current >= 1
        ? docsComplete
          ? { statusText: tt('stepStatus.received'), statusColor: 'gray' as const }
          : { statusText: tt('stepStatus.notReceived'), statusColor: 'orange' as const }
        : {}),
    },
    {
      key: 'acceptanceApproval',
      doc: tt('stepDocs.acceptanceApproval'),
      ...(current >= 2
        ? {
            statusText: tt(`approvalStates.${approvalKey}`),
            statusColor: APPROVAL_COLORS[approvalKey],
          }
        : {}),
    },
    { key: 'accepted', doc: tt('stepDocs.accepted') },
  ];

  const nplCode = (code?: string) =>
    code && openNpl ? (
      <button type="button" className={styles.link} onClick={() => openNpl(code)}>
        {code}
      </button>
    ) : (
      (code ?? '-')
    );

  const collateralRow = (c: TradeCollateral, index: number) => (
    <div key={`${c.cltrAstCd}-${index}`} className={styles.collateralRow}>
      <span className={styles.collateralBullet}>ㄴ</span>
      <span>
        {c.cltrAstCd && openCollateral ? (
          <button
            type="button"
            className={styles.link}
            onClick={() => openCollateral(c.cltrAstCd!)}
          >
            {c.cltrAstCd}
          </button>
        ) : (
          (c.cltrAstCd ?? '-')
        )}{' '}
        {c.cltrAstNm}
      </span>
      <span>
        {c.cltrAstLclsfCd ? codeLabel('trade.collateralCategories', c.cltrAstLclsfCd) : '-'}
      </span>
      <span>{tt('details.latestAppraisedValue')}: -</span>
      <span>{tt('details.legalStatus')}: -</span>
    </div>
  );

  const nplCard = (npl: TradeNpl) => {
    const collaterals = npl.collaterals ?? [];
    return (
      <div key={npl.bndCd ?? npl.loanCtrtNo} className={styles.nplCard}>
        <div className={styles.nplRow}>
          {!isLot && <span className={styles.tag}>{tt('details.single')}</span>}
          <strong>{nplCode(npl.bndCd)}</strong>
          <span>{npl.bndNm || '-'}</span>
          <span>{tt('details.debtor')}: -</span>
          <span>
            {tt('details.branch')}: {npl.crdtrNm || '-'}
          </span>
          <span>
            {tt('details.outstandingPrincipal')}: <strong>{money(npl.prnBlnc)}</strong>
          </span>
          <span>{tt('details.overdueInterest')}: -</span>
          <span>{npl.expsrYn === 'Y' ? tt('details.listed') : tt('details.notListed')}</span>
          <span>
            {collaterals.length > 0
              ? tt('details.collateralCount', { count: collaterals.length })
              : tt('details.unsecured')}
          </span>
        </div>
        {collaterals.map(collateralRow)}
      </div>
    );
  };

  const summaryParts = [
    isLot ? tt('details.countLot', { count: 1 }) : null,
    isLot || npls.length !== 1
      ? tt('details.countNpls', { count: npls.length })
      : tt('details.countNpl', { count: 1 }),
    tt('details.countCollateral', { count: collateralCount }),
  ]
    .filter(Boolean)
    .join(', ');

  const saleRows: SaleRow[] = isLot
    ? [
        {
          key: 'lot',
          lot: true,
          code: detail.bndLotId ?? '-',
          name: detail.bndLotNm ?? '-',
          principal: sale.principal,
          price: detail.prpDsplPrc,
          rate: sale.discountRate,
        },
        ...npls.map((npl) => ({
          key: npl.bndCd ?? npl.loanCtrtNo ?? '',
          lot: false,
          code: npl.bndCd ?? '-',
          name: npl.bndNm ?? '-',
          principal: npl.prnBlnc,
        })),
      ]
    : npls.map((npl) => ({
        key: npl.bndCd ?? npl.loanCtrtNo ?? '',
        lot: false,
        code: npl.bndCd ?? '-',
        name: npl.bndNm ?? '-',
        principal: npl.prnBlnc,
        price: detail.prpDsplPrc,
        rate: sale.discountRate,
      }));

  const saleColumns: TableColumnsType<SaleRow> = [
    {
      title: isLot ? tt('details.lotCode') : t('trade.common.nplCode'),
      key: 'code',
      render: (_v, r) => (r.lot ? <strong>{r.code}</strong> : r.code),
    },
    { title: isLot ? tt('details.lotName') : t('trade.common.nplName'), dataIndex: 'name' },
    {
      title: tt('details.outstandingPrincipal'),
      dataIndex: 'principal',
      align: 'right',
      render: (v?: number) => money(v),
    },
    {
      title: isLot ? tt('details.askingPriceLot') : t('trade.common.askingPrice'),
      dataIndex: 'price',
      align: 'right',
      render: (v?: number) => money(v),
    },
    {
      title: tt('details.discountRate'),
      dataIndex: 'rate',
      align: 'right',
      render: (v?: number, r?: SaleRow) => (r && (r.lot || !isLot) ? formatRate(v) : '-'),
    },
  ];

  const footer = (
    <div className={styles.footer}>
      <ActionButton action="close" onClick={onClose}>
        {t('messages.dialog.close')}
      </ActionButton>
      {canWrite && canEditApplication(detail) && (
        <ActionButton intent="primary" appearance="filled" onClick={() => onEdit(detail)}>
          {t('common.edit')}
        </ActionButton>
      )}
    </div>
  );

  const block = (
    index: SaleStepIndex,
    subtitleKey: string,
    children: ReactNode,
    action?: ReactNode,
  ) => {
    const key = STEP_KEYS[index];
    return (
      <Block
        id={key}
        number={index + 1}
        title={tt(`steps.${key}`)}
        subtitle={tt(`blockSubtitles.${subtitleKey}`)}
        phase={phaseOf(index)}
        open={isOpen(key, stepDefaultOpen(index))}
        action={action}
        onToggle={() => toggle(key, stepDefaultOpen(index))}
        refs={blockRefs}
      >
        {children}
      </Block>
    );
  };

  return (
    <>
      <Popup open width={1200} title={title} onCancel={onClose} footer={footer}>
        <span hidden data-record-key={srvcAplyId} />
        <div className={styles.titleRow}>
          <h2 className={styles.heading}>{title}</h2>
          <ActionButton intent="quaternary" appearance="outlined" onClick={() => setSub('history')}>
            {tt('viewHistory')}
          </ActionButton>
        </div>

        <div className={styles.summary}>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>{t('trade.common.applicationNo')}</span>
            <strong className={styles.summaryValue}>{applicationNo(detail)}</strong>
            <span className={styles.badges}>
              {status && (
                <StatusBadge color={status.color} variant="filled">
                  {t(`trade.saleApplication.statuses.${status.key}`)}
                </StatusBadge>
              )}
              <StatusBadge>
                {t(
                  `trade.saleApplication.channels.${detail.aplyPathCd === 'MANL' ? 'MANL' : 'WEB'}`,
                )}
              </StatusBadge>
            </span>
          </div>
          <span className={styles.divider} />
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>{t('trade.common.applicant')}</span>
            <strong className={styles.summaryValue}>{applicantName}</strong>
            <span className={styles.summaryNote}>{memberTypeText || '-'}</span>
          </div>
          <span className={styles.divider} />
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>{t('trade.common.askingPrice')}</span>
            <strong className={styles.summaryValue}>{money(detail.prpDsplPrc, currency)}</strong>
          </div>
          <span className={styles.divider} />
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>
              {t('trade.application.board.applicationDate')}
            </span>
            <strong className={styles.summaryValue}>{formatDateDash(detail.srvcAplyDmy)}</strong>
          </div>
          <span className={styles.divider} />
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>{t('trade.common.receiver')}</span>
            <strong className={styles.summaryValue}>{detail.rcptEmpNm || '-'}</strong>
            <span className={styles.summaryNote}>
              {detail.rcptDt ? formatDateDash(detail.rcptDt) : '-'}
            </span>
          </div>
        </div>

        {!accepted && <div className={styles.notAccepted}>{tt('notYetAccepted')}</div>}
        <ol className={styles.stepper}>
          {stepCards.map((card, index) => {
            const phase = phaseOf(index);
            return (
              <li key={card.key} className={styles.stepCard} data-phase={phase}>
                <button
                  type="button"
                  className={styles.stepButton}
                  disabled={phase === 'next'}
                  onClick={() => goTo(index as SaleStepIndex)}
                >
                  <span className={styles.stepCircle}>{index + 1}</span>
                  <span className={styles.stepTitle}>{tt(`steps.${card.key}`)}</span>
                  <span className={styles.stepDoc}>{card.doc}</span>
                  {phase === 'stopped' ? (
                    <StatusBadge color="red" variant="filled">
                      {tt('stepStatus.discontinued')}
                    </StatusBadge>
                  ) : (
                    card.statusText && (
                      <StatusBadge color={card.statusColor} variant="outlined">
                        {card.statusText}
                      </StatusBadge>
                    )
                  )}
                </button>
              </li>
            );
          })}
        </ol>

        {block(
          0,
          'receipt',
          <div className={styles.fields}>
            <Field label={t('trade.common.applicationStatus')}>
              {status ? t(`trade.saleApplication.statuses.${status.key}`) : '-'}
            </Field>
            <Field label={t('trade.common.applicationChannel')}>
              {t(`trade.saleApplication.channels.${detail.aplyPathCd === 'MANL' ? 'MANL' : 'WEB'}`)}
            </Field>
            {detail.srvcPrcsSttsCd === 'CNCL' && (
              <Field label={tt('discontinuationReason')} wide>
                {detail.cnclRsnCn || '-'}
              </Field>
            )}
            <Field label={tt('contractType')}>
              {tt(`contractTypes.${detail.ctrtKndCd === 'BASE_ANX' ? 'BASE_ANX' : 'MDT'}`)}
            </Field>
            {detail.ctrtKndCd === 'BASE_ANX' && (
              <Field label={tt('masterAgreementNo')}>{detail.baseCtrtCd || '-'}</Field>
            )}
          </div>,
        )}

        {block(
          1,
          'documentCheck',
          documents.length === 0 ? (
            <div className={styles.notice}>{tt('noDocuments')}</div>
          ) : (
            <ul className={styles.documents}>
              {documents.map((doc) => (
                <li key={doc.docTypCd ?? doc.docTypNm}>
                  <AppCheckbox checked={doc.rcvYn === 'Y'} disabled>
                    {doc.docTypNm || doc.docTypCd}
                  </AppCheckbox>
                  <span className={styles.tag}>
                    {doc.reqYn === 'N' ? tt('optionalDocuments') : tt('requiredDocuments')}
                  </span>
                </li>
              ))}
            </ul>
          ),
        )}

        {block(
          2,
          'acceptanceApproval',
          <div className={styles.fields}>
            <Field label={tt('staffInCharge')}>{detail.tkcgEmpNm || '-'}</Field>
            <Field label={tt('approver')}>{approverStep?.empNm || '-'}</Field>
            <Field label={tt('approvalStatus')}>
              {approvalKey === 'notRequested' ? (
                '-'
              ) : (
                <StatusBadge color={APPROVAL_COLORS[approvalKey]}>
                  {tt(`approvalStates.${approvalKey}`)}
                </StatusBadge>
              )}
            </Field>
            <Field label={t('trade.common.approvalDate')}>
              {approverStep?.status === 'APPROVED' ? formatDateDash(approverStep.processedAt) : '-'}
            </Field>
            {approvalKey === 'rejected' && (
              <Field label={tt('rejectionReason')} wide>
                {detail.rjctRsnCn || approverStep?.comment || '-'}
              </Field>
            )}
          </div>,
          canRequest || approvalKey === 'rejected' ? (
            <ActionButton
              intent="quaternary"
              appearance="outlined"
              disabled={
                !canWrite || approvalKey === 'inApproval' || !actions.has('REQUEST_APPROVAL')
              }
              onClick={() => setSub('request')}
            >
              {tt('requestApproval')}
            </ActionButton>
          ) : undefined,
        )}

        {block(
          3,
          'accepted',
          <div className={styles.fields}>
            <Field label={tt('contractNo')} wide>
              {detail.srvcCtrtNo || detail.srvcCtrtCd || tt('noContract')}
            </Field>
          </div>,
        )}

        <Block
          id={DETAILS_KEY}
          title={tt('details.title')}
          phase="current"
          open={isOpen(DETAILS_KEY, detailsDefaultOpen)}
          onToggle={() => toggle(DETAILS_KEY, detailsDefaultOpen)}
          refs={blockRefs}
          action={
            <ActionButton intent="quaternary" appearance="outlined" onClick={() => setSub('form')}>
              {tt('details.viewApplication')}
            </ActionButton>
          }
        >
          <h3 className={styles.sectionTitle}>{tt('details.applicantInformation')}</h3>
          <div className={styles.fields}>
            <Field label={tt('details.name')}>{applicantName}</Field>
            <Field label={t('trade.common.memberCode')}>
              {detail.mbrNo ? (
                <>
                  <button type="button" className={styles.link} onClick={() => setSub('member')}>
                    {detail.mbrNo}
                  </button>
                  {memberTypeText && <span className={styles.muted}> {memberTypeText}</span>}
                </>
              ) : (
                '-'
              )}
            </Field>
            <Field label={tt('details.phone')}>{member?.telno || '-'}</Field>
            {/* TODO(schema): the application detail / member lookup do not return the address. */}
            <Field label={tt('details.address')}>-</Field>
          </div>

          <h3 className={styles.sectionTitle}>{tt('details.otherInformation')}</h3>
          <div className={styles.fields}>
            <Field label={t('trade.common.currency')}>{currency || '-'}</Field>
          </div>

          <h3 className={styles.sectionTitle}>{tt('details.targetNpls')}</h3>
          {npls.length === 0 ? (
            <div className={styles.notice}>{tt('details.noLinkedNpls')}</div>
          ) : (
            <>
              <div className={styles.linkedTitle}>
                {tt('details.linkedNpls', { summary: summaryParts })}
              </div>
              {isLot ? (
                <div className={styles.lotCard}>
                  <div className={styles.lotRow}>
                    <span className={styles.tag}>{tt('details.lot')}</span>
                    <strong>{detail.bndLotId ?? '-'}</strong>
                    <span>{detail.bndLotNm ?? '-'}</span>
                    <span>
                      {tt('details.countNpls', { count: npls.length })},{' '}
                      {tt('details.countCollateral', { count: collateralCount })}
                    </span>
                    <span>
                      {tt('details.outstandingPrincipal')}: <strong>{money(sale.principal)}</strong>
                    </span>
                  </div>
                  <div className={styles.lotChildren}>{npls.map(nplCard)}</div>
                </div>
              ) : (
                npls.map(nplCard)
              )}
            </>
          )}

          <h3 className={styles.sectionTitle}>{tt('details.saleInformation')}</h3>
          <DataTable<SaleRow>
            rowKey="key"
            columns={saleColumns}
            dataSource={saleRows}
            pagination={false}
            rowClassName={(r) => (r.lot ? styles.lotTableRow : '')}
          />
          <div className={styles.feeRow}>
            <span className={styles.fieldLabel}>{tt('details.estimatedFee')}</span>
            <strong>{money(sale.estimatedFee, currency)}</strong>
            <span className={styles.muted}>ⓘ {tt('details.feeNote')}</span>
          </div>
        </Block>
      </Popup>

      {sub === 'history' && (
        <SaleApplicationHistoryPopup
          histories={detail.histories ?? []}
          onClose={() => setSub(null)}
        />
      )}
      {sub === 'form' && (
        <ApplicationFormPopup srvcAplyId={srvcAplyId} onClose={() => setSub(null)} />
      )}
      {sub === 'member' && detail.mbrNo && (
        <MemberDetailModal
          visible
          member={memberItemFor(detail.mbrNo, detail.mbrNm)}
          onClose={() => setSub(null)}
        />
      )}
      {sub === 'request' && (
        <ApprovalRequestPopup
          atrzProcCd={RECEIPT_PROCESS}
          atrzHstryId={detail.atrzHstryId}
          details={[
            { label: t('trade.common.applicationNo'), value: applicationNo(detail) },
            { label: t('trade.common.member'), value: `${applicantName} (${detail.mbrNo ?? '-'})` },
          ]}
          onSubmit={async (body) => {
            const response = await requestApproval.mutateAsync({
              kind: 'sale',
              id: srvcAplyId,
              body,
            });
            toast.success(response.message || t('messages.approval.requested'));
            setSub(null);
          }}
          onClose={() => setSub(null)}
        />
      )}
    </>
  );
}
