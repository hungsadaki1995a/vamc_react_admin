import { useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import ActionButton from '@/components/common/actions/ActionButton';
import StatusBadge from '@/components/common/badge/StatusBadge';
import Popup from '@/components/common/popup/Popup';
import AppRadio from '@/components/inputs/AppRadio';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import { useNotify } from '@/hooks/use-notify';
import { RECEIPT_OFFICER_STEP, approverStepOf } from '@/api/common/approval-api';
import { applicationNo, tradeProcessCode } from '@/api/trade/trade-api';
import type {
  ApplicationTarget,
  SaveTradeApplicationRequest,
  TradeApplicationDetail,
} from '@/api/trade/trade-api';
import EmployeeSearchPopup from '@/features/approval/_shared/EmployeeSearchPopup';
import OcrAutoFill from '@/features/npl/_shared/OcrAutoFill';
import { parseMoney } from '@/features/npl/npl-management/npl-utils';
import { useAuthStore } from '@/stores/auth-store';
import ApplicationContact from '../_shared/ApplicationContact';
import {
  BlockTitle,
  DocumentChecklist,
  Field,
  LimitedTextArea,
  PickInput,
  ProgressStepper,
  Summary,
} from '../_shared/ApplicationFields';
import type { Phase, StepBadge } from '../_shared/ApplicationFields';
import ApplicationHistory from '../_shared/ApplicationHistory';
import ApplicationTargetSearch from '../_shared/ApplicationTargetSearch';
import { LinkedTargets, PickedTarget } from '../_shared/ApplicationTargets';
import { MemberSearchPopup } from '../_shared/TradeLookupPopups';
import { contactError, mergeContact } from '../_shared/application-contact';
import type { Contact } from '../_shared/application-contact';
import {
  STEPS,
  approvalOf,
  channelText,
  common,
  consulting,
  currentStep,
  dateText,
  dmyText,
  editRights,
  isReceiver,
  feeAmountText,
  memberTypeText,
  moneyText,
  saveQuestions,
  statusText,
  targetText,
  typedMoneyText,
} from '../_shared/application-display';
import { STATUSES } from '../_shared/application-filters';
import { useApplicationNationality } from '../_shared/use-application-details';
import { EditFooter } from '../_shared/PopupFooters';
import { useApplicationDocuments } from '../_shared/use-application-documents';
import { useApplicationSave } from '../_shared/use-application-save';
import { useApplicationOcr } from '../_shared/use-application-ocr';
import { useMemberLookup } from '../_shared/use-trade-application-form';
import PurchaseApproval from './PurchaseApproval';
import ViewPurchaseApplication from './ViewPurchaseApplication';
import {
  isLinkedTarget,
  isLotApplication,
  nationalityText,
  purchase,
  targetBody,
} from './purchase-display';
import type { Currency } from './purchase-display';
import { useFeeEstimate, useSettled } from '../_shared/use-fee-estimate';
import form from '../_shared/application-form.module.scss';
import parts from '../_shared/application-parts.module.scss';
import styles from './purchase.module.scss';

// Register / Edit Debt Purchase Brokerage Application (VPA050101P01, Figma 5029:149691, policies 5029:150423).

const RECEIPT_PROCESS = tradeProcessCode('purchase', 'RCPT');

type ErrorKey = 'member' | 'target' | 'price' | 'reason' | 'staff';
type SubPopup = 'history' | 'view' | 'member' | 'npl' | 'staff' | 'approver' | 'request' | null;
interface Person {
  no: string;
  name: string;
}
const personOf = (no?: string, name?: string): Person | null =>
  no ? { no, name: name || no } : null;

export default function PurchaseFormPopup({
  detail: d,
  focusStaff,
  onClose,
}: {
  /** null = Register. */
  detail: TradeApplicationDetail | null;
  /** Opened by [Assign Staff]: show the Acceptance Approval block. */
  focusStaff?: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { toast, dialog } = useNotify();
  const me = useAuthStore((s) => s.user);
  const receiver = useAuthStore((s) => isReceiver(s.roles));
  const isEdit = d !== null;
  const offline = d?.aplyPathCd !== 'WEB';
  const { saving, register, write, discontinue } = useApplicationSave('purchase', onClose);

  const [discontinuing, setDiscontinuing] = useState(false);
  const [reason, setReason] = useState('');
  const [staff, setStaff] = useState(personOf(d?.tkcgEmpNo, d?.tkcgEmpNm));
  const [approver, setApprover] = useState(personOf(d?.approverEmpNo, d?.approverEmpNm));
  const [mbrNo, setMbrNo] = useState<string | null>(d?.mbrNo ?? null);
  const [contact, setContact] = useState<Contact>({});
  const [crncCd, setCrncCd] = useState<Currency>(d?.crncCd === 'USD' ? 'USD' : 'VND');
  /** The listing picked with [Link NPL]; null = the stored one (Edit) or none yet (Register). */
  const [target, setTarget] = useState<ApplicationTarget | null>(null);
  /** Desired purchase price as a plain number in text, '' = empty. */
  const [price, setPrice] = useState(d?.prpDsplPrc == null ? '' : String(d.prpDsplPrc));
  const [files, setFiles] = useState<File[]>([]);
  const [errors, setErrors] = useState<Partial<Record<ErrorKey, string>>>({});
  const [sub, setSub] = useState<SubPopup>(null);
  const clearError = (key: ErrorKey) => setErrors((prev) => ({ ...prev, [key]: undefined }));

  const documents = useApplicationDocuments('purchase', d ?? undefined);
  const { data: member } = useMemberLookup(isEdit ? null : mbrNo);
  const storedNationality = useApplicationNationality('purchase', d?.srvcAplyId ?? null);

  // ── What the signed-in employee may change ──────────────────────────────────
  const rights = editRights(d, receiver);
  const { status, closed, pendingApproval } = rights;
  const canUpdate = rights.update;
  const isMe = (person: Person | null) => !!person && person.no === me?.usrId;
  // Registering for another staff in charge: only that person may save the document check afterwards.
  const canDocuments = rights.documents && (isEdit || !staff || isMe(staff));
  const approval = d ? approvalOf(d) : null;
  const rejected = d?.approvalStage === 'REJECTED';

  // ── Derived values ──────────────────────────────────────────────────────────
  const amount = price === '' ? undefined : Number(price);
  const priceStored = isEdit && amount === d.prpDsplPrc && crncCd === (d.crncCd || 'VND');
  // The fee of the stored price comes with the application; another price asks the server once typing stops.
  const settled = useSettled(amount);
  const estimate = useFeeEstimate(
    'purchase',
    priceStored && d.feeEstimate ? undefined : settled,
    crncCd,
  );
  const fee = priceStored && d.feeEstimate ? d.feeEstimate : estimate.data;
  const feeText =
    amount === undefined
      ? '-'
      : (!priceStored || !d.feeEstimate) && (settled !== amount || estimate.isFetching)
        ? '…'
        : feeAmountText(fee);

  const lot = target ? target.trgtTypeCd === 'LOT' : !!d && isLotApplication(d);
  const askingText = target
    ? moneyText(target.askPrc, target.crncCd)
    : moneyText(d?.askPrc, d?.askCrncCd || d?.crncCd);
  const linked = !!target || !!(d && (d.lot || d.npls?.length));

  const applicant = isEdit ? d.mbrNm : member?.orgnzNm || member?.mbrNm;
  const memberType = memberTypeText(isEdit ? d.mbrTypeCd : member?.mbrTypeCd);
  const nationality = nationalityText(isEdit ? storedNationality.data : member?.ntnCd);
  const channel = channelText(offline ? 'MANL' : 'WEB');
  const statusBadge = status && (
    <StatusBadge color={STATUSES[status][1]} variant="filled">
      {statusText(status)}
    </StatusBadge>
  );
  const title = purchase(`form.${isEdit ? 'editTitle' : 'registerTitle'}`);
  const priceLabel = purchase('desiredPurchasePrice');
  // Form 15 fills the applicant (Register), the currency and the price; the contact of an offline application (Edit)
  const ocr = useApplicationOcr({
    kind: 'purchase',
    currency: crncCd,
    onMember: isEdit
      ? undefined
      : (no) => {
          setMbrNo(no);
          clearError('member');
        },
    onCurrency: setCrncCd,
    onPrice: (value) => {
      setPrice(value);
      clearError('price');
    },
    priceLabel,
    onContact: d ? (value) => setContact((prev) => mergeContact(d, prev, value)) : undefined,
  });

  // ── Changes against the stored application ─────────────────────────────────
  const body: SaveTradeApplicationRequest = isEdit && offline ? { ...contact } : {};
  if (d) {
    if (crncCd !== (d.crncCd || 'VND')) body.crncCd = crncCd;
    if (amount !== undefined && amount !== d.prpDsplPrc) body.prpDsplPrc = amount;
    if (approver && approver.no !== d.approverEmpNo) body.approverEmpNo = approver.no;
    if (target) Object.assign(body, targetBody(target));
  }
  const staffChanged = !!staff && staff.no !== d?.tkcgEmpNo;
  // Emptying the stored price is a change too, one that [Save] refuses.
  const priceCleared = d?.prpDsplPrc != null && price === '';
  const fieldsChanged = Object.keys(body).length > 0 || files.length > 0 || priceCleared;
  const hasChanges = isEdit && (fieldsChanged || documents.changed || staffChanged);

  // ── Actions ─────────────────────────────────────────────────────────────────
  const validate = (): boolean => {
    const next: Partial<Record<ErrorKey, string>> = {};
    if (!mbrNo) next.member = t('messages.trade.memberRequired');
    // Values the employee cannot change must not block the document check or the staff change.
    if (!isEdit || (canUpdate && fieldsChanged)) {
      if (!linked) next.target = t('messages.trade.nplLinkRequired');
      if (isEdit ? priceCleared || amount === 0 : !amount)
        next.price = t('messages.trade.desiredPurchasePriceRequired');
    }
    if (!isEdit && documents.changed && !staff) next.staff = t('messages.trade.staffForDocuments');
    setErrors(next);
    const invalidContact = contactError(contact);
    if (invalidContact) toast.error(invalidContact);
    return Object.keys(next).length === 0 && !invalidContact;
  };

  const confirm = (content: string, onOk: () => void) =>
    dialog.confirm({
      content,
      okText: t('messages.dialog.confirm'),
      cancelText: t('messages.dialog.cancel'),
      onOk,
    });

  const handleSubmit = async () => {
    if (d && discontinuing) {
      if (!reason.trim()) {
        setErrors({ reason: t('messages.trade.discontinuationReasonRequired') });
        return;
      }
      confirm(
        hasChanges
          ? t('messages.trade.confirmDiscontinueUnsaved')
          : t('messages.trade.confirmDiscontinue'),
        () => void discontinue(d.srvcAplyId, reason.trim()),
      );
      return;
    }
    if (d && !hasChanges) {
      toast.info(t('messages.trade.noChanges'));
      return;
    }
    if (!validate()) return;
    if (d) {
      const changes = { body, files, documents, staff: staffChanged ? staff : null };
      const questions = saveQuestions(documents, staffChanged ? staff?.name : undefined);
      if (questions.length) confirm(questions.join(' '), () => void write(d, changes));
      else await write(d, changes);
      return;
    }
    if (!target || !mbrNo || !amount) return;
    await register(
      {
        mbrNo,
        crncCd,
        prpDsplPrc: amount,
        ...targetBody(target),
        aplySttsCd: staff ? 'PRCS' : 'RCPT',
        tkcgEmpNo: staff?.no,
        approverEmpNo: approver?.no,
      },
      files,
      documents,
    );
  };

  // ── Stepper ─────────────────────────────────────────────────────────────────
  const current = d ? currentStep(d) - 1 : 0;
  const phaseOf = (index: number): Phase =>
    index < current || status === 'ACCEPTED'
      ? 'completed'
      : index === current
        ? 'current'
        : index === 3
          ? 'disabled'
          : 'next';
  /** Discontinuing happens in the first block, so that one is active meanwhile. */
  const blockPhaseOf = (index: number): Phase => {
    if (!discontinuing) return phaseOf(index);
    if (index === 0) return 'current';
    return index === current ? 'next' : phaseOf(index);
  };

  const received = common('detail.stepStatus.received');
  const stepBadges: (StepBadge | null)[] = [
    { color: 'green', text: received },
    documents.request.complete
      ? { color: 'green', text: received }
      : {
          color: 'orange',
          text: isEdit
            ? common('form.notReceivedCount', { count: documents.missing })
            : common('detail.stepStatus.notReceived'),
        },
    approval ??
      (current === 2
        ? { color: 'gray', text: common('detail.approvalStates.notRequested') }
        : null),
    null,
  ];

  const blockTitle = (index: 0 | 1 | 2 | 3, action?: ReactNode) => (
    <BlockTitle
      phase={blockPhaseOf(index)}
      number={index + 1}
      title={common(`detail.steps.${STEPS[index]}`)}
      subtitle={common(`detail.blockSubtitles.${STEPS[index]}`)}
      action={action}
      blockRef={
        index === 2 && focusStaff
          ? (el) => {
              // Once only: the flag stays on the element.
              if (!el || el.dataset.focused) return;
              el.dataset.focused = 'true';
              window.setTimeout(() => el.scrollIntoView({ block: 'start' }), 300);
            }
          : undefined
      }
    />
  );

  const clearLabel = common('form.clear');
  const memberPlaceholder = common('form.filledOnMember');
  const addressPlaceholder = common('form.selectOnMember');
  const storedFiles = d?.files ?? [];
  const running = d?.activePurchaseCtrtCd && (d.activePurchaseCtrtNo || d.activePurchaseCtrtCd);

  return (
    <>
      <Popup
        open
        width={1200}
        className={form.popup}
        title={title}
        mask={{ closable: false }}
        onCancel={onClose}
        footer={
          <EditFooter
            register={!isEdit}
            saving={saving}
            disabled={saving || (isEdit && closed)}
            onCancel={onClose}
            onSave={() => void handleSubmit()}
          />
        }
      >
        <div className={form.content}>
          <div className={form.titleRow}>
            <h2>{title}</h2>
            {isEdit && (
              <ActionButton
                intent="quaternary"
                appearance="outlined"
                onClick={() => setSub('history')}
              >
                {common('detail.viewHistory')}
              </ActionButton>
            )}
          </div>

          <Summary
            status={statusBadge}
            channel={channel}
            cells={[
              {
                label: t('trade.common.applicationNo'),
                value: d ? applicationNo(d) : common('form.issuedOnRegistration'),
              },
              { label: t('trade.common.applicant'), value: applicant, note: memberType },
              {
                label: priceLabel,
                value: amount === undefined ? undefined : moneyText(amount, crncCd),
              },
              {
                label: t('trade.application.board.applicationDate'),
                value: d ? dmyText(d.srvcAplyDmy) : undefined,
              },
              {
                label: t('trade.common.receiver'),
                value: d ? d.rcptEmpNm : me?.usrNm,
                note: d?.rcptDt && common('form.receivedOn', { date: dateText(d.rcptDt) }),
              },
            ]}
          />

          {running && (
            <div className={styles.notice} role="alert">
              {t('trade.application.popup.purchaseRunning', { no: running })}
            </div>
          )}

          <ProgressStepper
            current={current}
            phaseOf={phaseOf}
            badgeOf={(index) => stepBadges[index]}
          />

          {blockTitle(
            0,
            rights.discontinue &&
              (discontinuing ? (
                <ActionButton
                  intent="secondary"
                  appearance="outlined"
                  onClick={() => {
                    setDiscontinuing(false);
                    setReason('');
                    clearError('reason');
                  }}
                >
                  {common('form.cancelDiscontinuation')}
                </ActionButton>
              ) : (
                <ActionButton
                  intent="danger"
                  appearance="outlined"
                  onClick={() => setDiscontinuing(true)}
                >
                  {common('form.discontinue')}
                </ActionButton>
              )),
          )}
          <div className={form.table}>
            <div className={form.row}>
              {isEdit && (
                <Field label={t('trade.common.applicationStatus')}>
                  <div>{statusBadge || '-'}</div>
                </Field>
              )}
              <Field label={t('trade.common.applicationChannel')}>{channel}</Field>
            </div>
            {discontinuing && (
              <div className={form.row}>
                <Field
                  label={common('detail.discontinuationReason')}
                  required
                  error={errors.reason}
                >
                  <LimitedTextArea
                    label={common('detail.discontinuationReason')}
                    rows={7}
                    placeholder={common('form.reasonPlaceholder')}
                    value={reason}
                    invalid={!!errors.reason}
                    onChange={(value) => {
                      setReason(value);
                      clearError('reason');
                    }}
                  />
                </Field>
              </div>
            )}
          </div>

          {blockTitle(1)}
          <div className={form.table}>
            <div className={form.row}>
              <Field label={common('form.receivedDocuments')}>
                <DocumentChecklist documents={documents} disabled={!canDocuments} />
                {!isEdit && !canDocuments && (
                  <div className={form.hint}>{t('messages.trade.documentsByStaffOnly')}</div>
                )}
              </Field>
            </div>
            {!documents.request.complete && (
              <div className={form.row}>
                <Field label={common('form.supplementRequest')}>
                  <LimitedTextArea
                    label={common('form.supplementRequest')}
                    rows={2}
                    placeholder={common('form.supplementPlaceholder')}
                    disabled={!canDocuments}
                    value={documents.note}
                    onChange={documents.setNote}
                  />
                </Field>
              </div>
            )}
          </div>

          {blockTitle(
            2,
            isEdit &&
              !closed &&
              (status === 'DOCUMENTS_COMPLETE' || pendingApproval || rejected) && (
                <ActionButton
                  intent="quaternary"
                  appearance="outlined"
                  disabled={pendingApproval || !rights.requestApproval || saving}
                  onClick={() => {
                    if (hasChanges) toast.info(t('messages.trade.saveBeforeApproval'));
                    else setSub('request');
                  }}
                >
                  {common('detail.requestApproval')}
                </ActionButton>
              ),
          )}
          <div className={form.table}>
            <div className={form.row}>
              <Field label={common('detail.staffInCharge')} error={errors.staff}>
                <PickInput
                  label={common('detail.staffInCharge')}
                  placeholder={common('form.selectStaff')}
                  value={staff?.name}
                  disabled={!rights.staff}
                  invalid={!!errors.staff}
                  clearLabel={clearLabel}
                  onOpen={() => setSub('staff')}
                  // An assigned application always keeps a staff in charge.
                  onClear={d?.tkcgEmpNo ? undefined : () => setStaff(null)}
                />
              </Field>
              <Field label={common('detail.approver')}>
                <PickInput
                  label={common('detail.approver')}
                  placeholder={common('form.selectApprover')}
                  value={approver?.name}
                  disabled={!canUpdate}
                  clearLabel={clearLabel}
                  onOpen={() => setSub('approver')}
                  onClear={d?.approverEmpNo ? undefined : () => setApprover(null)}
                />
              </Field>
            </div>
            {isEdit && (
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
            )}
            {rejected && (
              <div className={form.row}>
                <Field label={common('detail.rejectionReason')}>{d.rjctRsnCn || '-'}</Field>
              </div>
            )}
          </div>

          {blockTitle(3)}

          <BlockTitle
            phase="next"
            title={targetText('title')}
            action={
              isEdit && (
                <ActionButton
                  intent="quaternary"
                  appearance="outlined"
                  onClick={() => setSub('view')}
                >
                  {targetText('viewApplication')}
                </ActionButton>
              )
            }
          />

          {offline && canUpdate && (
            <div className={form.ocr}>
              <OcrAutoFill
                confirmReplace={false}
                unavailableMessage={t('messages.trade.saleOcrUnavailable')}
                onAttach={(selected) => setFiles((prev) => [...prev, ...selected])}
                {...ocr}
              />
              {storedFiles.length + files.length > 0 && (
                <ul className={form.files} aria-label={common('form.attachedDocuments')}>
                  {storedFiles.map((file) => (
                    <li key={`${file.fileUnqId}-${file.fileSeq}`}>{file.fileNm}</li>
                  ))}
                  {files.map((file, index) => (
                    <li key={`${file.name}-${file.lastModified}-${index}`}>
                      {file.name}{' '}
                      <span className={form.sub}>
                        ({isEdit ? common('form.pendingFile') : consulting('form.registering')})
                      </span>
                      <ActionButton
                        intent="text"
                        onClick={() => setFiles((prev) => prev.filter((_, i) => i !== index))}
                      >
                        {t('trade.common.remove')}
                      </ActionButton>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <section>
            <h4>{targetText('applicantInformation')}</h4>
            {isEdit ? (
              <div className={`${form.table} ${styles.applicant}`}>
                <div className={form.row}>
                  <Field label={targetText('name')}>{applicant || '-'}</Field>
                  <Field label={t('trade.common.memberCode')}>
                    <span>
                      {d.mbrNo || '-'} <span className={form.sub}>{memberType}</span>
                    </span>
                  </Field>
                </div>
                <div className={form.row}>
                  <Field label={purchase('form.nationality')}>{nationality}</Field>
                </div>
                <ApplicationContact
                  detail={d}
                  changes={contact}
                  onChange={offline && canUpdate ? setContact : undefined}
                />
              </div>
            ) : (
              <div className={`${form.table} ${styles.applicant}`}>
                <div className={form.row}>
                  <Field label={targetText('name')}>
                    <TextInput disabled placeholder={memberPlaceholder} value={applicant ?? ''} />
                  </Field>
                  <Field label={t('trade.common.memberCode')} required error={errors.member}>
                    <div className={form.memberPick}>
                      <PickInput
                        label={t('trade.common.memberCode')}
                        placeholder={common('form.memberPlaceholder')}
                        value={mbrNo ?? undefined}
                        invalid={!!errors.member}
                        clearLabel={clearLabel}
                        onOpen={() => setSub('member')}
                        onClear={() => setMbrNo(null)}
                      />
                      {memberType && <span className={form.sub}>{memberType}</span>}
                    </div>
                  </Field>
                </div>
                <div className={form.row}>
                  <Field label={purchase('form.nationality')}>{nationality}</Field>
                </div>
                <div className={form.row}>
                  <Field label={targetText('phone')}>
                    <div className={parts.phone}>
                      <AppSelect
                        disabled
                        aria-label={consulting('form.countryCode')}
                        value={'+' + (member?.phoneCode || '84').replace(/^\+/, '')}
                      />
                      <TextInput
                        disabled
                        placeholder={memberPlaceholder}
                        value={member?.phoneNumber || member?.telno || ''}
                      />
                    </div>
                  </Field>
                </div>
                <div className={form.row}>
                  <Field label={targetText('address')}>
                    <div className={form.address}>
                      <AppSelect
                        disabled
                        placeholder={addressPlaceholder}
                        value={member?.address?.mctpvNm || member?.mctpvNm || undefined}
                      />
                      <AppSelect
                        disabled
                        placeholder={addressPlaceholder}
                        value={member?.address?.distNm || member?.distNm || undefined}
                      />
                      <TextInput
                        disabled
                        placeholder={memberPlaceholder}
                        value={member?.address?.daddr || member?.daddr || ''}
                      />
                    </div>
                  </Field>
                </div>
              </div>
            )}
          </section>

          <section>
            <h4>{targetText('otherInformation')}</h4>
            <div className={form.table}>
              <div className={form.row}>
                <Field label={t('trade.common.currency')}>
                  <AppRadio.Group
                    value={crncCd}
                    disabled={!canUpdate}
                    options={['VND', 'USD']}
                    onChange={(e) => {
                      setCrncCd(e.target.value as Currency);
                      // VND has no decimals.
                      setPrice((prev) => prev.split('.')[0]);
                    }}
                  />
                </Field>
              </div>
            </div>
          </section>

          <section>
            <div className={form.sectionHead}>
              <h4>{targetText('targetNpls')}</h4>
              {/* The listing of an online application is the one the customer applied for. */}
              {offline && canUpdate && (
                <ActionButton
                  intent="quaternary"
                  appearance="outlined"
                  onClick={() => setSub('npl')}
                >
                  {common('form.linkNpl')}
                </ActionButton>
              )}
            </div>
            {target ? (
              <PickedTarget target={target} />
            ) : (
              <LinkedTargets lot={d?.lot} npls={d?.npls} />
            )}
            {errors.target && (
              <div className={form.error} role="alert">
                {errors.target}
              </div>
            )}
          </section>

          <section>
            <h4>{purchase('form.purchaseInformation')}</h4>
            <div className={form.table}>
              <div className={form.row}>
                <Field label={lot ? targetText('askingPriceLot') : t('trade.common.askingPrice')}>
                  {askingText}
                </Field>
              </div>
              <div className={form.row}>
                <Field label={priceLabel} required error={errors.price}>
                  <TextInput
                    aria-label={priceLabel}
                    inputMode="decimal"
                    maxLength={24}
                    placeholder={purchase('form.pricePlaceholder')}
                    disabled={!canUpdate}
                    status={errors.price ? 'error' : undefined}
                    value={typedMoneyText(price, crncCd)}
                    onChange={(e) => {
                      setPrice(parseMoney(e.target.value, crncCd));
                      clearError('price');
                    }}
                  />
                </Field>
              </div>
              <div className={form.row}>
                <Field label={targetText('estimatedFee')}>
                  <span>{feeText}</span>
                  <span className={styles.feeNote}>ⓘ {targetText('feeNote')}</span>
                </Field>
              </div>
            </div>
          </section>
        </div>
      </Popup>

      {sub === 'history' && d && (
        <ApplicationHistory kind="purchase" detail={d} onClose={() => setSub(null)} />
      )}
      {sub === 'view' && d && <ViewPurchaseApplication detail={d} onClose={() => setSub(null)} />}
      {sub === 'member' && (
        <MemberSearchPopup
          onClose={() => setSub(null)}
          onSelect={(picked) => {
            setMbrNo(picked.mbrNo);
            clearError('member');
            setSub(null);
          }}
        />
      )}
      {sub === 'npl' && (
        <ApplicationTargetSearch
          kind="purchase"
          onClose={() => setSub(null)}
          onSelect={(picked) => {
            setTarget(d && isLinkedTarget(d, picked) ? null : picked);
            clearError('target');
            setSub(null);
          }}
        />
      )}
      {(sub === 'staff' || sub === 'approver') && (
        <EmployeeSearchPopup
          source={{
            type: 'candidates',
            atrzProcCd: RECEIPT_PROCESS,
            stpNo: sub === 'staff' ? RECEIPT_OFFICER_STEP : approverStepOf(RECEIPT_PROCESS),
            atrzHstryId: d?.atrzHstryId,
          }}
          onClose={() => setSub(null)}
          onSelect={(employee) => {
            const person = { no: employee.empNo, name: employee.empNm };
            if (sub === 'staff') {
              setStaff(person);
              clearError('staff');
              if (!isEdit && !isMe(person)) documents.clear();
            } else setApprover(person);
            setSub(null);
          }}
        />
      )}
      {sub === 'request' && d && (
        <PurchaseApproval
          id={d.srvcAplyId}
          running={running || undefined}
          onClose={() => setSub(null)}
          onSent={onClose}
        />
      )}
    </>
  );
}
