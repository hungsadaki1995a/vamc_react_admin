import { useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import ActionButton from '@/components/common/actions/ActionButton';
import StatusBadge from '@/components/common/badge/StatusBadge';
import type { StatusBadgeColor } from '@/components/common/badge/StatusBadge';
import Popup from '@/components/common/popup/Popup';
import AppCheckbox from '@/components/inputs/AppCheckbox';
import AppRadio from '@/components/inputs/AppRadio';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import { useNotify } from '@/hooks/use-notify';
import { RECEIPT_OFFICER_STEP, approverStepOf } from '@/api/common/approval-api';
import { applicationNo, getTradeApplication, tradeProcessCode } from '@/api/trade/trade-api';
import type {
  ConsultingTarget,
  SaveTradeApplicationRequest,
  TradeApplicationDetail,
} from '@/api/trade/trade-api';
import EmployeeSearchPopup from '@/features/approval/_shared/EmployeeSearchPopup';
import OcrAutoFill from '@/features/npl/_shared/OcrAutoFill';
import { useAuthStore } from '@/stores/auth-store';
import { errorMessage } from '@/utils/system-utils';
import { MemberSearchPopup } from '../_shared/TradeLookupPopups';
import {
  useCancelApplication,
  useCheckApplicationDocuments,
} from '../_shared/use-trade-application-actions';
import {
  useMemberLookup,
  useSaveTradeApplication,
  useUploadFormScans,
} from '../_shared/use-trade-application-form';
import {
  useChangeTradeApplicationOfficer,
  useReceiptTradeApplication,
} from '../_shared/use-trade-applications';
import ConsultingApproval from './ConsultingApproval';
import ConsultingContact from './ConsultingContact';
import {
  BlockTitle,
  Field,
  LimitedTextArea,
  PickInput,
  StepCircle,
  Summary,
} from './ConsultingFields';
import type { Phase } from './ConsultingFields';
import ConsultingHistory from './ConsultingHistory';
import ConsultingTargetSearch from './ConsultingTargetSearch';
import { ConsultingTargets, LinkedTarget } from './ConsultingTargets';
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
import { contactError } from './contact';
import type { Contact } from './contact';
import { CONSULTING_TYPES, STATUSES } from './filters';
import type { ConsultingType } from './filters';
import { useConsultingDocuments } from './use-consulting-documents';
import { useConsultingFeeEstimate, useConsultingFeeItems } from './use-consulting';
import form from '../sale-application-management/sale-application-form.module.scss';
import styles from './consulting.module.scss';

// Register / Edit Consulting Application (VPA050103P01, Figma 5029:162005, policies 5029:163120).

const RECEIPT_PROCESS = tradeProcessCode('consulting', 'RCPT');

type ErrorKey = 'member' | 'target' | 'item' | 'purpose' | 'reason' | 'staff';
type SubPopup = 'history' | 'view' | 'member' | 'npl' | 'staff' | 'approver' | 'request' | null;
interface Person {
  no: string;
  name: string;
}
const personOf = (no?: string, name?: string): Person | null =>
  no ? { no, name: name || no } : null;

export default function ConsultingFormPopup({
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
  const isEdit = d !== null;
  const offline = d?.aplyPathCd !== 'WEB';

  const save = useSaveTradeApplication();
  const upload = useUploadFormScans();
  const cancel = useCancelApplication();
  const check = useCheckApplicationDocuments();
  const change = useChangeTradeApplicationOfficer();
  const receive = useReceiptTradeApplication();
  const saving = [save, upload, cancel, check, change, receive].some((m) => m.isPending);

  const [type, setType] = useState<ConsultingType>(d?.cnsltTyCd ?? 'SALE');
  const [inquiry, setInquiry] = useState(d?.srcInqryPstNo ?? '');
  const [discontinuing, setDiscontinuing] = useState(false);
  const [reason, setReason] = useState('');
  const [staff, setStaff] = useState(personOf(d?.tkcgEmpNo, d?.tkcgEmpNm));
  const [approver, setApprover] = useState(personOf(d?.approverEmpNo, d?.approverEmpNm));
  const [mbrNo, setMbrNo] = useState<string | null>(d?.mbrNo ?? null);
  const [contact, setContact] = useState<Contact>({});
  const [crncCd, setCrncCd] = useState(d?.crncCd === 'USD' ? 'USD' : 'VND');
  const [target, setTarget] = useState<ConsultingTarget | null>(null);
  const [fee, setFee] = useState(d?.feeMngId ?? '');
  const [purpose, setPurpose] = useState(d?.cnsltDmndPrpsCn ?? '');
  const [files, setFiles] = useState<File[]>([]);
  const [errors, setErrors] = useState<Partial<Record<ErrorKey, string>>>({});
  const [sub, setSub] = useState<SubPopup>(null);
  const clearError = (key: ErrorKey) => setErrors((prev) => ({ ...prev, [key]: undefined }));

  const documents = useConsultingDocuments(d ?? undefined);
  const { data: member } = useMemberLookup(isEdit ? null : mbrNo);
  const items = useConsultingFeeItems();
  const estimate = useConsultingFeeEstimate(fee, crncCd);

  // ── What the signed-in employee may change (older servers send no list) ─────
  const can = (action: string) => !d?.availableActions || d.availableActions.includes(action);
  const status = d ? displayStatusOf(d) : undefined;
  const closed = status === 'ACCEPTED' || status === 'DISCONTINUED';
  const pendingApproval = status === 'PENDING_APPROVAL';
  const canUpdate = !isEdit || (!closed && !pendingApproval && can('UPDATE'));
  const canStaff = !isEdit || (!closed && (can('RECEIVE') || can('CHANGE_OFFICER')));
  const canDocuments =
    !isEdit || (!closed && !pendingApproval && (can('CHECK_DOCUMENTS') || can('RECEIVE')));
  const canDiscontinue = isEdit && !closed && !pendingApproval && can('CANCEL');
  const approval = d ? approvalOf(d) : null;
  const rejected = d?.approvalStage === 'REJECTED';

  // ── Derived values ──────────────────────────────────────────────────────────
  const itemOptions = (items.data ?? []).map((i) => ({ label: itemName(i.name), value: i.feeId }));
  if (d?.feeMngId && !itemOptions.some((o) => o.value === d.feeMngId))
    itemOptions.unshift({ value: d.feeMngId, label: itemName(d.feeArtclNm || d.feeMngId) });
  const fees = estimate.data ?? (isEdit && fee === d.feeMngId ? d.feeEstimate : undefined);
  const itemLabel = itemOptions.find((o) => o.value === fee)?.label;
  const applicant = isEdit ? d.mbrNm : member?.orgnzNm || member?.mbrNm;
  const memberType = memberTypeText(isEdit ? d.mbrTypeCd : member?.mbrTypeCd);
  const channel = channelText(offline ? 'MANL' : 'WEB');
  const statusBadge = status && (
    <StatusBadge color={STATUSES[status][1]} variant="filled">
      {statusText(status)}
    </StatusBadge>
  );
  const title = consulting(`form.${isEdit ? 'editTitle' : 'registerTitle'}`);

  // ── Changes against the stored application ─────────────────────────────────
  const body: SaveTradeApplicationRequest = isEdit && offline ? { ...contact } : {};
  if (d) {
    if (inquiry.trim() !== (d.srcInqryPstNo ?? '')) body.srcInqryPstNo = inquiry.trim();
    if (fee && fee !== d.feeMngId) body.feeMngId = fee;
    if (purpose.trim() !== (d.cnsltDmndPrpsCn ?? '').trim()) body.cnsltDmndPrpsCn = purpose.trim();
    if (crncCd !== (d.crncCd || 'VND')) body.crncCd = crncCd as 'VND' | 'USD';
    if (approver && approver.no !== d.approverEmpNo) body.approverEmpNo = approver.no;
  }
  const staffChanged = !!staff && staff.no !== d?.tkcgEmpNo;
  const fieldsChanged = Object.keys(body).length > 0 || files.length > 0;
  const hasChanges = isEdit && (fieldsChanged || documents.changed || staffChanged);

  // ── Actions ─────────────────────────────────────────────────────────────────
  const validate = (): boolean => {
    const next: Partial<Record<ErrorKey, string>> = {};
    if (!mbrNo) next.member = t('messages.trade.memberRequired');
    // Values the employee cannot change must not block the document check or the staff change.
    if (!isEdit || (canUpdate && fieldsChanged)) {
      const linked = d ? !!(d.lot || d.npls?.length || d.collaterals?.length) : !!target;
      if (!linked) next.target = t('messages.trade.nplLinkRequired');
      if (!fee) next.item = t('messages.trade.consultingItemRequired');
      if (!purpose.trim()) next.purpose = t('messages.trade.consultingPurposeRequired');
    }
    setErrors(next);
    const invalidContact = contactError(contact);
    if (invalidContact) toast.error(invalidContact);
    return Object.keys(next).length === 0 && !invalidContact;
  };

  const register = async () => {
    if (!target || !mbrNo) return;
    const scans = files.length
      ? await upload.mutateAsync({ kind: 'consulting', files })
      : undefined;
    const result = await save.mutateAsync({
      kind: 'consulting',
      id: null,
      body: {
        mbrNo,
        cnsltTyCd: type,
        srcInqryPstNo: inquiry.trim() || undefined,
        feeMngId: fee,
        cnsltDmndPrpsCn: purpose.trim(),
        crncCd: crncCd as 'VND' | 'USD',
        ...(target.trgtTypeCd === 'LOT' ? { bndLotId: target.bndLotId } : { bndCd: target.bndCd }),
        aplySttsCd: staff ? 'PRCS' : 'RCPT',
        tkcgEmpNo: staff?.no,
        approverEmpNo: approver?.no,
        scanFileId: scans?.fileUnqId,
      },
    });
    // The checklist exists only once the application does.
    if (documents.changed) {
      try {
        const id = result.data?.srvcAplyId;
        if (!id) throw new Error(t('messages.trade.documentsNotSaved'));
        const checklist = (await getTradeApplication('consulting', id)).data?.documents;
        if (!checklist?.length) throw new Error(t('messages.trade.documentsNotSaved'));
        await check.mutateAsync({
          kind: 'consulting',
          id,
          ...documents.prepare(checklist).request,
        });
      } catch (error) {
        toast.warning(
          t('messages.trade.registeredDocumentsFailed', { reason: errorMessage(error) }),
        );
        onClose();
        return;
      }
    }
    toast.success(t('messages.trade.registered'));
    onClose();
  };

  const write = async (stored: TradeApplicationDetail) => {
    const id = stored.srvcAplyId;
    const key = { kind: 'consulting', id } as const;
    const receiving =
      !!stored.availableActions?.includes('RECEIVE') || stored.srvcPrcsSttsCd === 'RCPT';
    let wrote = false;
    try {
      if (fieldsChanged) {
        let request = body;
        if (files.length) {
          const group = await upload.mutateAsync({
            kind: 'consulting',
            files,
            fileUnqId: stored.esntlDcmntScnFile,
          });
          request = { ...body, scanFileId: group.fileUnqId };
        }
        await save.mutateAsync({ ...key, body: request });
        wrote = true;
      }
      // Receiving comes first: only the officer in charge records the documents.
      if (documents.changed && !receiving) {
        await check.mutateAsync({ ...key, ...documents.request });
        wrote = true;
      }
      if (staffChanged && staff) {
        await (receiving ? receive : change).mutateAsync({ ...key, tkcgEmpNo: staff.no });
        wrote = true;
      }
      if (documents.changed && receiving) await check.mutateAsync({ ...key, ...documents.request });
      toast.success(t('messages.trade.saved'));
      onClose();
    } catch (error) {
      const message = errorMessage(error);
      toast.error(wrote ? t('messages.trade.partlySaved', { reason: message }) : message);
      // Reopening reads what was stored, so a retry does not repeat it.
      if (wrote) onClose();
    }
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
        () => {
          cancel
            .mutateAsync({ kind: 'consulting', id: d.srvcAplyId, reason: reason.trim() })
            .then(() => {
              toast.success(t('messages.trade.saved'));
              onClose();
            })
            .catch((error: unknown) => toast.error(errorMessage(error)));
        },
      );
      return;
    }
    if (d && !hasChanges) {
      toast.info(t('messages.trade.noChanges'));
      return;
    }
    if (!validate()) return;
    if (d) {
      const questions = [
        documents.changed &&
          (documents.request.complete
            ? t('messages.trade.confirmDocumentsComplete')
            : documents.request.missingNote
              ? t('messages.trade.confirmSupplement')
              : t('messages.trade.confirmChecklist')),
        staffChanged && t('messages.trade.confirmStaff', { name: staff?.name }),
      ].filter(Boolean);
      if (questions.length) confirm(questions.join(' '), () => void write(d));
      else await write(d);
      return;
    }
    try {
      await register();
    } catch (error) {
      toast.error(errorMessage(error));
    }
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
  const stepBadges: ({ color: StatusBadgeColor; text: string } | null)[] = [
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
  const linkButton = (
    <ActionButton intent="quaternary" appearance="outlined" onClick={() => setSub('npl')}>
      {common('form.linkNpl')}
    </ActionButton>
  );

  return (
    <>
      <Popup
        open
        width={1200}
        className={form.popup}
        title={title}
        footerAlign="right"
        mask={{ closable: false }}
        onCancel={onClose}
        cancelText={t('messages.dialog.cancel')}
        onConfirm={() => void handleSubmit()}
        confirmText={isEdit ? t('trade.common.save') : t('trade.common.register')}
        confirmLoading={saving}
        confirmDisabled={saving || (isEdit && closed)}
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
                label: t('trade.common.consultingType'),
                value: typeText(type),
                note: itemLabel,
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

          <ol className={form.stepper}>
            {STEPS.map((step, index) => {
              const badge = stepBadges[index];
              return (
                <li
                  key={step}
                  data-phase={phaseOf(index)}
                  aria-current={index === current ? 'step' : undefined}
                >
                  <div className={form.stepHead}>
                    <StepCircle phase={phaseOf(index)} number={index + 1} />
                    <strong>{common(`detail.steps.${step}`)}</strong>
                  </div>
                  <div className={form.stepDoc}>
                    <span>{common(`detail.stepDocs.${step}`)}</span>
                    {badge && <StatusBadge color={badge.color}>{badge.text}</StatusBadge>}
                  </div>
                </li>
              );
            })}
          </ol>

          {blockTitle(
            0,
            canDiscontinue &&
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
              {isEdit ? (
                <>
                  <Field label={t('trade.common.applicationStatus')}>
                    <div>{statusBadge || '-'}</div>
                  </Field>
                  <Field label={t('trade.common.consultingType')}>{typeText(type)}</Field>
                </>
              ) : (
                <Field label={t('trade.common.consultingType')} required>
                  <AppSelect<ConsultingType>
                    className={styles.typeSelect}
                    aria-label={t('trade.common.consultingType')}
                    value={type}
                    options={CONSULTING_TYPES.map((value) => ({ value, label: typeText(value) }))}
                    onChange={(value) => {
                      setType(value);
                      // A purchase consulting takes listed NPLs only: pick again.
                      setTarget(null);
                    }}
                  />
                </Field>
              )}
            </div>
            <div className={form.row}>
              {discontinuing ? (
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
              ) : (
                <Field label={consulting('form.linkedInquiry')}>
                  <TextInput
                    aria-label={consulting('form.linkedInquiry')}
                    placeholder={consulting('form.inquiryPlaceholder')}
                    maxLength={20}
                    disabled={!canUpdate}
                    value={inquiry}
                    onChange={(e) => setInquiry(e.target.value)}
                  />
                </Field>
              )}
            </div>
          </div>

          {blockTitle(1)}
          <div className={form.table}>
            <div className={form.row}>
              <Field label={common('form.receivedDocuments')}>
                <div className={form.documents}>
                  {documents.types.map((doc) => (
                    <AppCheckbox
                      key={doc.docTypCd}
                      disabled={!canDocuments}
                      checked={documents.received.has(doc.docTypCd)}
                      onChange={(e) => documents.toggle(doc.docTypCd, e.target.checked)}
                    >
                      {doc.label}
                    </AppCheckbox>
                  ))}
                </div>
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
                  disabled={pendingApproval || !can('REQUEST_APPROVAL') || saving}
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
                  disabled={!canStaff}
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
            title={common('detail.details.title')}
            action={
              isEdit && (
                <ActionButton
                  intent="quaternary"
                  appearance="outlined"
                  onClick={() => setSub('view')}
                >
                  {common('detail.details.viewApplication')}
                </ActionButton>
              )
            }
          />

          {offline && canUpdate && (
            <div className={form.ocr}>
              <OcrAutoFill
                confirmReplace={false}
                unavailableMessage={t('messages.trade.consultingOcrUnavailable')}
                onAttach={(selected) => setFiles((prev) => [...prev, ...selected])}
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
            <h4>{common('detail.details.applicantInformation')}</h4>
            {isEdit ? (
              <div className={form.table}>
                <div className={form.row}>
                  <Field label={common('detail.details.name')}>{applicant || '-'}</Field>
                  <Field label={t('trade.common.memberCode')}>
                    <span>
                      {d.mbrNo || '-'} <span className={form.sub}>{memberType}</span>
                    </span>
                  </Field>
                </div>
                <ConsultingContact
                  detail={d}
                  changes={contact}
                  onChange={offline && canUpdate ? setContact : undefined}
                />
              </div>
            ) : (
              <div className={form.table}>
                <div className={form.row}>
                  <Field label={common('detail.details.name')}>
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
                  <Field label={common('detail.details.phone')}>
                    <div className={styles.phone}>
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
                  <Field label={common('detail.details.address')}>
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
            <h4>{common('detail.details.otherInformation')}</h4>
            <div className={form.table}>
              <div className={form.row}>
                <Field label={t('trade.common.currency')}>
                  <AppRadio.Group
                    value={crncCd}
                    disabled={!canUpdate}
                    options={['VND', 'USD']}
                    onChange={(e) => setCrncCd(e.target.value as string)}
                  />
                </Field>
              </div>
            </div>
          </section>

          <section>
            <h4>{common('detail.details.targetNpls')}</h4>
            {isEdit ? (
              <ConsultingTargets npls={d.npls} lot={d.lot} collaterals={d.collaterals} />
            ) : target ? (
              <LinkedTarget target={target} actions={linkButton} />
            ) : (
              <ConsultingTargets actions={linkButton} />
            )}
            {errors.target && (
              <div className={form.error} role="alert">
                {errors.target}
              </div>
            )}
          </section>

          <section>
            <h4>{consulting('form.purposeSection')}</h4>
            <div className={form.table}>
              <div className={form.row}>
                <Field label={consulting('form.item')} required error={errors.item}>
                  <AppSelect
                    className={styles.itemSelect}
                    aria-label={consulting('form.item')}
                    placeholder={consulting('form.selectItem')}
                    loading={items.isFetching}
                    disabled={!canUpdate}
                    status={errors.item ? 'error' : undefined}
                    options={itemOptions}
                    value={fee || undefined}
                    onChange={(value: string) => {
                      setFee(value);
                      clearError('item');
                    }}
                  />
                </Field>
              </div>
              <div className={form.row}>
                <Field label={common('detail.details.estimatedFee')}>
                  {fee ? feeText(fees) : '-'}
                </Field>
              </div>
              <div className={form.row}>
                <Field label={consulting('form.purposeSection')} required error={errors.purpose}>
                  <LimitedTextArea
                    label={consulting('form.purposeSection')}
                    rows={9}
                    max={3000}
                    placeholder={consulting('form.purposePlaceholder')}
                    disabled={!canUpdate}
                    invalid={!!errors.purpose}
                    value={purpose}
                    onChange={(value) => {
                      setPurpose(value);
                      clearError('purpose');
                    }}
                  />
                </Field>
              </div>
            </div>
          </section>
        </div>
      </Popup>

      {sub === 'history' && d && (
        <ConsultingHistory id={d.srvcAplyId} onClose={() => setSub(null)} />
      )}
      {sub === 'view' && d && <ViewConsultingApplication detail={d} onClose={() => setSub(null)} />}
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
        <ConsultingTargetSearch
          type={type}
          onClose={() => setSub(null)}
          onSelect={(picked) => {
            setTarget(picked);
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
            if (sub === 'staff') setStaff(person);
            else setApprover(person);
            setSub(null);
          }}
        />
      )}
      {sub === 'request' && d && (
        <ConsultingApproval id={d.srvcAplyId} onClose={() => setSub(null)} onSent={onClose} />
      )}
    </>
  );
}
