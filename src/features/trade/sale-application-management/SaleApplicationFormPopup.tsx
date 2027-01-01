import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import { closeCircleFilled, search as searchIcon } from '@/assets/images';
import ActionButton from '@/components/common/actions/ActionButton';
import StatusBadge from '@/components/common/badge/StatusBadge';
import type { StatusBadgeColor } from '@/components/common/badge/StatusBadge';
import Popup from '@/components/common/popup/Popup';
import DataTable from '@/components/common/table/DataTable';
import AppCheckbox from '@/components/inputs/AppCheckbox';
import AppRadio from '@/components/inputs/AppRadio';
import AppSelect from '@/components/inputs/AppSelect';
import TextArea from '@/components/inputs/TextArea';
import TextInput from '@/components/inputs/TextInput';
import { useCommonCodes } from '@/hooks/use-common-codes';
import { useNotify } from '@/hooks/use-notify';
import { useOpenDetail } from '@/hooks/use-detail-handoff';
import { FULL_MEMBER_GRADE } from '@/api/member/member-lookup-api';
import { RECEIPT_OFFICER_STEP, approverStepOf } from '@/api/common/approval-api';
import { applicationNo, tradeProcessCode } from '@/api/trade/trade-api';
import type { TradeApplicationDetail, TradeDocument } from '@/api/trade/trade-api';
import EmployeeSearchPopup from '@/features/approval/_shared/EmployeeSearchPopup';
import OcrAutoFill from '@/features/npl/_shared/OcrAutoFill';
import {
  COLLATERAL_MENU,
  NPL_MENU,
  formatMoney,
  parseMoney,
} from '@/features/npl/npl-management/npl-utils';
import { useAuthStore } from '@/stores/auth-store';
import { errorMessage } from '@/utils/system-utils';
import { MemberSearchPopup } from '../_shared/TradeLookupPopups';
import ApplicationTargetSearch from '../_shared/ApplicationTargetSearch';
import ApplicationHistory from '../_shared/ApplicationHistory';
import type { NplTarget } from '../_shared/TradeLookupPopups';
import { useCancelApplication } from '../_shared/use-trade-application-actions';
import { feeAmountText, isReceiver } from '../_shared/application-display';
import { useFeeEstimate, useSettled } from '../_shared/use-fee-estimate';
import { useApplicationOcr } from '../_shared/use-application-ocr';
import { useMemberLookup, useUploadFormScans } from '../_shared/use-trade-application-form';
import ApplicationFormPopup from './ApplicationFormPopup';
import SaleApprovalRequest from './SaleApprovalRequest';
import {
  changedSaleFields,
  decideDocuments,
  formatTypedMoney,
  isDocumentsComplete,
  targetOf,
  isRequiredDocument,
  linkedFromApplication,
  linkedFromPick,
  saleDocuments,
} from './sale-application-form';
import type { ContractKind, LinkedNpl, LinkedTarget, SaleCurrency } from './sale-application-form';
import {
  computeSaleInfo,
  deriveSaleStatus,
  deriveStepState,
  formatDateDash,
  formatRate,
} from './sale-application-utils';
import {
  useEditSaleApplication,
  useLinkedTarget,
  useRegisterSaleApplication,
} from './use-sale-application-form';
import styles from '../_shared/application-form.module.scss';

// Register / Edit Debt Sale Brokerage Application (VPA050102P01, Figma 5029:155519, policies 5029:156325).
// TODO: the server now also offers contact changes and a new NPL link for stored offline applications, and the approval
// round. This popup does not use them yet, so Edit shows contact and NPLs read only.

const RECEIPT_PROCESS = tradeProcessCode('sale', 'RCPT');
const MAX_TEXT = 1000;
/** Longest Master Agreement No. the server accepts (`baseCtrtNo`). */
const MAX_AGREEMENT_NO = 50;
/** Members offered by the Member Code search. */
const FULL_MEMBERS = { mbrGrdCds: [FULL_MEMBER_GRADE] };
const STEPS = ['receipt', 'documentCheck', 'acceptanceApproval', 'accepted'] as const;

type Phase = 'completed' | 'current' | 'next' | 'disabled';
type ErrorKey = 'baseCtrt' | 'reason' | 'staff' | 'member' | 'target' | 'price';
type SubPopup = 'history' | 'form' | 'member' | 'staff' | 'approver' | 'npl' | 'request' | null;

interface Person {
  no: string;
  name: string;
}

const personOf = (no?: string, name?: string): Person | null =>
  no ? { no, name: name || no } : null;

const receivedOf = (documents: TradeDocument[] = []) =>
  new Set(documents.flatMap((doc) => (doc.rcvYn === 'Y' && doc.docTypCd ? [doc.docTypCd] : [])));

function StepCircle({ phase, number }: { phase: Phase; number: number }) {
  return <span className={styles.circle}>{phase === 'completed' ? '✓' : number}</span>;
}

function BlockTitle({
  phase,
  number,
  title,
  subtitle,
  action,
  blockRef,
}: {
  phase: Phase;
  number?: number;
  title: string;
  subtitle?: string;
  action?: ReactNode;
  blockRef?: (el: HTMLDivElement | null) => void;
}) {
  return (
    <div ref={blockRef} className={styles.blockTitle} data-phase={phase}>
      {number !== undefined && <StepCircle phase={phase} number={number} />}
      <h3>{title}</h3>
      {subtitle && <span className={styles.subtitle}>{subtitle}</span>}
      {action && <span className={styles.blockAction}>{action}</span>}
    </div>
  );
}

function Field({
  label,
  required,
  error,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className={styles.field}>
      <div className={styles.label}>
        <span>
          {label}
          {/* No-break space: the mark stays with the last word. */}
          {required && <em className={styles.required}>{'\u00a0*'}</em>}
        </span>
      </div>
      <div className={styles.value}>
        {children}
        {error && (
          <div className={styles.error} role="alert">
            {error}
          </div>
        )}
      </div>
    </div>
  );
}

/** Search input of the design: read only, a click opens the search popup. */
function PickInput({
  label,
  value,
  placeholder,
  disabled,
  invalid,
  clearLabel,
  onOpen,
  onClear,
}: {
  label: string;
  value?: string;
  placeholder: string;
  disabled?: boolean;
  invalid?: boolean;
  clearLabel: string;
  onOpen: () => void;
  onClear?: () => void;
}) {
  return (
    <div className={styles.pick}>
      <button
        type="button"
        className={styles.pickButton}
        aria-label={value ? `${label}: ${value}` : `${label}: ${placeholder}`}
        data-empty={!value}
        data-invalid={invalid}
        disabled={disabled}
        onClick={onOpen}
      >
        <span className={styles.pickText}>{value || placeholder}</span>
        <img src={searchIcon} alt="" width={16} height={16} />
      </button>
      {value && onClear && !disabled && (
        <button
          type="button"
          className={styles.pickClear}
          aria-label={clearLabel}
          onClick={onClear}
        >
          <img src={closeCircleFilled} alt="" width={14} height={14} />
        </button>
      )}
    </div>
  );
}

function LimitedTextArea({
  label,
  value,
  placeholder,
  rows,
  disabled,
  invalid,
  onChange,
}: {
  label: string;
  value: string;
  placeholder: string;
  rows: number;
  disabled?: boolean;
  invalid?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <>
      <TextArea
        aria-label={label}
        rows={rows}
        maxLength={MAX_TEXT}
        placeholder={placeholder}
        value={value}
        disabled={disabled}
        status={invalid ? 'error' : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
      <div className={styles.counter}>{`${value.length}/${MAX_TEXT}`}</div>
    </>
  );
}

function LinkedNplCard({ npl, single }: { npl: LinkedNpl; single: boolean }) {
  const { t } = useTranslation();
  const openNpl = useOpenDetail(NPL_MENU);
  const openCollateral = useOpenDetail(COLLATERAL_MENU);
  const legalStatuses = useCommonCodes('CLTR_AST_LGL_STTS_CD');
  return (
    <div className={styles.nplCard}>
      <div className={styles.nplHead}>
        {single && <StatusBadge>{t('trade.saleApplication.detail.details.single')}</StatusBadge>}
        {openNpl ? (
          <button type="button" className={styles.link} onClick={() => openNpl(npl.code)}>
            <strong>{npl.code}</strong>
          </button>
        ) : (
          <strong>{npl.code}</strong>
        )}
        <span>{npl.name || '-'}</span>
        {npl.debtor && (
          <span className={styles.sub} title={t('trade.saleApplication.detail.details.debtor')}>
            {npl.debtor}
          </span>
        )}
        {npl.branch && (
          <span className={styles.sub} title={t('trade.saleApplication.detail.details.branch')}>
            {npl.branch}
          </span>
        )}
        <span className={styles.nplAmounts}>
          <span>
            <span className={styles.sub}>
              {t('trade.saleApplication.detail.details.outstandingPrincipal')}
            </span>{' '}
            <strong>{formatMoney(npl.principal, npl.currency)}</strong>
          </span>
          <span>
            <span className={styles.sub}>
              {t('trade.saleApplication.detail.details.overdueInterest')}
            </span>{' '}
            {formatMoney(npl.overdueInterest, npl.currency)}
          </span>
          <span className={styles.sub}>
            {npl.listed
              ? t('trade.saleApplication.detail.details.listed')
              : t('trade.saleApplication.detail.details.notListed')}
          </span>
        </span>
      </div>
      <div className={styles.collaterals}>
        <span className={styles.sub}>
          {npl.collateralCount > 0
            ? t('trade.saleApplication.detail.details.collateralCount', {
                count: npl.collateralCount,
              })
            : t('trade.saleApplication.detail.details.unsecured')}
        </span>
        {npl.collaterals.map((c, index) => {
          const text = [c.code, c.name].filter(Boolean).join(' ') || '-';
          const code = c.code;
          return (
            <div key={code ?? index} className={styles.collateral}>
              {code && openCollateral ? (
                <button type="button" className={styles.link} onClick={() => openCollateral(code)}>
                  {text}
                </button>
              ) : (
                <span>{text}</span>
              )}
              <span>{c.category ?? '-'}</span>
              <span>
                <span className={styles.sub}>
                  {t('trade.saleApplication.detail.details.latestAppraisedValue')}
                </span>{' '}
                {formatMoney(c.appraisedValue, c.currency)}
              </span>
              <span>
                <span className={styles.sub}>
                  {t('trade.saleApplication.detail.details.legalStatus')}
                </span>{' '}
                {c.legalStatusText ||
                  legalStatuses.find(({ value }) => value === c.legalStatusCd)?.label ||
                  c.legalStatusCd ||
                  '-'}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface SaleRow {
  code: string;
  name?: string;
}

export interface SaleApplicationFormPopupProps {
  /** null = Register. */
  detail: TradeApplicationDetail | null;
  /** [Assign Staff] of the list: show the Staff in Charge and the approver first. */
  focusStaff?: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export default function SaleApplicationFormPopup({
  detail: initialDetail,
  focusStaff,
  onClose,
  onSaved,
}: SaleApplicationFormPopupProps) {
  const { t } = useTranslation();
  const { toast, dialog } = useNotify();
  const me = useAuthStore((s) => s.user);
  const receiver = useAuthStore((s) => isReceiver(s.roles));
  const priceId = useId();

  // Stored application the form is compared with; read again when only a part of a save went through.
  const [detail, setDetail] = useState(initialDetail);
  const isEdit = detail !== null;
  const offline = detail?.aplyPathCd !== 'WEB';

  const register = useRegisterSaleApplication();
  const edit = useEditSaleApplication();
  const upload = useUploadFormScans();
  const cancelApplication = useCancelApplication();

  const [ctrtKndCd, setCtrtKndCd] = useState<ContractKind>(
    detail?.ctrtKndCd === 'BASE_ANX' ? 'BASE_ANX' : 'MDT',
  );
  const [baseCtrtNo, setBaseCtrtNo] = useState(detail?.baseCtrtNo ?? detail?.baseCtrtCd ?? '');
  const [discontinuing, setDiscontinuing] = useState(false);
  const [reason, setReason] = useState('');
  const [received, setReceived] = useState<ReadonlySet<string>>(() =>
    receivedOf(detail?.documents),
  );
  const [note, setNote] = useState(detail?.msngDcmntCn ?? '');
  const approverStep = detail?.steps?.find((step) => step.stpNm === '1ST_ATRZ');
  const [staff, setStaff] = useState(personOf(detail?.tkcgEmpNo, detail?.tkcgEmpNm));
  const [approver, setApprover] = useState(personOf(detail?.approverEmpNo, detail?.approverEmpNm));
  const [mbrNo, setMbrNo] = useState<string | null>(detail?.mbrNo ?? null);
  const [crncCd, setCrncCd] = useState<SaleCurrency>(detail?.crncCd === 'USD' ? 'USD' : 'VND');
  const [target, setTarget] = useState<NplTarget | null>(null);
  const [price, setPrice] = useState(detail?.prpDsplPrc == null ? '' : String(detail.prpDsplPrc));
  const [scanFileId, setScanFileId] = useState(detail?.esntlDcmntScnFile);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [errors, setErrors] = useState<Partial<Record<ErrorKey, string>>>({});
  const [sub, setSub] = useState<SubPopup>(null);

  const memberQuery = useMemberLookup(mbrNo);
  const member = mbrNo && memberQuery.data?.mbrNo === mbrNo ? memberQuery.data : undefined;
  const linkedQuery = useLinkedTarget(isEdit ? null : target);

  const clearError = (key: ErrorKey) => setErrors((prev) => ({ ...prev, [key]: undefined }));
  const saving =
    register.isPending || edit.isPending || upload.isPending || cancelApplication.isPending;

  // ── What the signed-in employee may change (older servers send no list) ─────
  const can = (action: string) =>
    !detail?.availableActions || detail.availableActions.includes(action);
  const isMe = (person: Person | null) => !!person && person.no === me?.usrId;
  const canUpdate = !isEdit || can('UPDATE');
  // Form 04 fills the applicant (Register), the currency and the asking price
  const ocr = useApplicationOcr({
    kind: 'sale',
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
    priceLabel: t('trade.common.askingPrice'),
  });
  // Registering with a staff in charge is a receipt: Receiver role or administrator.
  const canStaff = isEdit ? can('RECEIVE') || can('CHANGE_OFFICER') : receiver;
  // Registering for another staff in charge: only that person may save the document check afterwards.
  const canDocuments = isEdit
    ? can('CHECK_DOCUMENTS') || isMe(staff)
    : receiver && (!staff || isMe(staff));

  // ── Derived values ──────────────────────────────────────────────────────────
  const linked: LinkedTarget | null = isEdit
    ? linkedFromApplication(detail)
    : target
      ? (linkedQuery.data ?? (linkedQuery.isError ? linkedFromPick(target) : null))
      : null;
  const linkedCollaterals = (linked?.npls ?? []).reduce((sum, npl) => sum + npl.collateralCount, 0);
  const documents = saleDocuments(detail?.documents, linkedCollaterals > 0);
  const documentsComplete = isDocumentsComplete(documents, received);
  const missingCount = documents.filter(
    (doc) => isRequiredDocument(doc) && !received.has(doc.docTypCd),
  ).length;
  const documentsEntered = received.size > 0 || (!documentsComplete && note.trim() !== '');
  const amount = price === '' ? undefined : Number(price);
  // A discount only makes sense between amounts of one currency.
  const comparable = !linked?.currency || linked.currency === crncCd;
  const principal = comparable ? linked?.principal : undefined;
  const sale = computeSaleInfo(principal === undefined ? [] : [{ prnBlnc: principal }], amount);
  // The fee of the stored price comes with the application; another price asks the server once typing stops.
  const storedFee =
    detail && amount === detail.prpDsplPrc && crncCd === (detail.crncCd || 'VND')
      ? detail.feeEstimate
      : undefined;
  const settled = useSettled(amount);
  const estimate = useFeeEstimate('sale', storedFee ? undefined : settled, crncCd);
  const feeText =
    amount === undefined || !linked
      ? '-'
      : !storedFee && (settled !== amount || estimate.isFetching)
        ? '…'
        : feeAmountText(storedFee ?? estimate.data);
  const priceExceeds = principal !== undefined && amount !== undefined && amount > principal;
  const priceError =
    errors.price ?? (priceExceeds ? t('messages.trade.askingPriceExceeds') : undefined);

  const status = detail ? deriveSaleStatus(detail) : null;
  const statusBadge = status && (
    <StatusBadge color={status.color} variant="filled">
      {t(`trade.saleApplication.statuses.${status.key}`)}
    </StatusBadge>
  );
  const channel = t(`trade.saleApplication.channels.${offline ? 'MANL' : 'WEB'}`);
  const current = detail ? deriveStepState(detail).current : 0;
  const phaseOf = (index: number): Phase =>
    index < current
      ? 'completed'
      : index === current
        ? 'current'
        : index === 3
          ? 'disabled'
          : 'next';
  const memberType = member?.mbrTypeCd ?? detail?.mbrTypeCd;
  const memberTypeText =
    memberType === 'P' || memberType === 'O' || memberType === 'F'
      ? t(`trade.saleApplication.detail.memberTypes.${memberType}`)
      : '';
  const applicant = member?.orgnzNm || member?.mbrNm || detail?.mbrNm || '';
  const approvalKey =
    detail?.approvalStage === 'IN_APPROVAL'
      ? 'inApproval'
      : detail?.approvalStage === 'REJECTED'
        ? 'rejected'
        : null;
  const title = t(`trade.saleApplication.form.${isEdit ? 'editTitle' : 'registerTitle'}`);

  // ── Changes against the stored application ─────────────────────────────────
  const formValues = { ctrtKndCd, baseCtrtNo, crncCd, price, approverEmpNo: approver?.no };
  const changes = detail
    ? {
        body: changedSaleFields(detail, { ...formValues, scanFileId }),
        documents: canDocuments
          ? decideDocuments(documents, received, note, detail.msngDcmntCn)
          : { decision: null, unsaved: false },
        staff: staff && staff.no !== detail.tkcgEmpNo ? staff : null,
      }
    : null;
  const hasChanges =
    !!changes &&
    (Object.keys(changes.body).length > 0 ||
      !!changes.documents.decision ||
      changes.documents.unsaved ||
      !!changes.staff ||
      pendingFiles.length > 0);

  // ── Actions ─────────────────────────────────────────────────────────────────
  const validate = (): boolean => {
    const next: Partial<Record<ErrorKey, string>> = {};
    if (!mbrNo) next.member = t('messages.trade.memberRequired');
    if (isEdit ? !linked : !target) next.target = t('messages.trade.saleNplLinkRequired');
    // Values the employee cannot change must not block the document check or the staff change.
    if (canUpdate) {
      if (ctrtKndCd === 'BASE_ANX' && !baseCtrtNo.trim())
        next.baseCtrt = t('messages.sys.fieldRequired', {
          label: t('trade.saleApplication.detail.masterAgreementNo'),
        });
      if (!next.target && !amount) next.price = t('messages.trade.askingPriceRequired');
    }
    const documentsToSave = isEdit ? !!changes?.documents.decision : documentsEntered;
    if (documentsToSave && !staff) next.staff = t('messages.trade.staffForDocuments');
    setErrors(next);
    return Object.keys(next).length === 0 && !(canUpdate && priceExceeds);
  };

  /** Uploads the attached documents once; a retry after a failed save reuses the group. */
  const uploadScans = async (): Promise<string | undefined> => {
    if (pendingFiles.length === 0) return scanFileId;
    const group = await upload.mutateAsync({
      kind: 'sale',
      files: pendingFiles,
      fileUnqId: scanFileId,
    });
    setScanFileId(group.fileUnqId);
    setPendingFiles([]);
    return group.fileUnqId;
  };

  const handleRegister = async () => {
    const scans = await uploadScans();
    const result = await register.mutateAsync({
      body: {
        mbrNo: mbrNo ?? undefined,
        ...(target?.type === 'npl' ? { bndCd: target.bndCd } : {}),
        ...(target?.type === 'lot' ? { bndLotId: target.bndLotId } : {}),
        ctrtKndCd,
        ...(ctrtKndCd === 'BASE_ANX' ? { baseCtrtNo: baseCtrtNo.trim() } : {}),
        crncCd,
        prpDsplPrc: amount,
        scanFileId: scans,
        approverEmpNo: approver?.no,
        ...(staff
          ? { aplySttsCd: 'PRCS' as const, tkcgEmpNo: staff.no }
          : { aplySttsCd: 'RCPT' as const }),
      },
      received,
      note: documentsComplete ? '' : note,
    });
    if (result.documentError) {
      toast.warning(
        t('messages.trade.registeredDocumentsFailed', {
          reason: errorMessage(result.documentError),
        }),
      );
    } else if (result.documentsUnsaved) {
      toast.warning(
        t('messages.trade.registeredDocumentsFailed', {
          reason: t('messages.trade.documentsNotSaved'),
        }),
      );
    } else {
      toast.success(t('messages.trade.saleRegistered'));
    }
    onSaved();
  };

  const handleEdit = async (stored: TradeApplicationDetail) => {
    if (!changes || !hasChanges) {
      toast.info(t('messages.trade.noChanges'));
      return;
    }
    const scans = await uploadScans();
    const body = changedSaleFields(stored, { ...formValues, scanFileId: scans });
    const result = await edit.mutateAsync({
      id: stored.srvcAplyId,
      body,
      documents: changes.documents.decision,
      staff: changes.staff && {
        empNo: changes.staff.no,
        receive: stored.srvcPrcsSttsCd === 'RCPT',
        isMe: isMe(changes.staff),
      },
    });
    if (result.error) {
      // The entered values stay; the next [Save] sends only what is still different.
      if (result.detail) setDetail(result.detail);
      toast.error(t('messages.trade.partlySaved', { reason: errorMessage(result.error) }));
      return;
    }
    if (changes.documents.unsaved) {
      toast.warning(t('messages.trade.documentsNotSaved'));
      // The rest is stored: stay, so the checks can be completed.
      if (Object.keys(body).length === 0 && !changes.staff && pendingFiles.length === 0) return;
    } else {
      toast.success(t('messages.trade.saleSaved'));
    }
    onSaved();
  };

  const handleDiscontinue = (id: string) => {
    if (!reason.trim()) {
      setErrors({ reason: t('messages.trade.discontinuationReasonRequired') });
      return;
    }
    dialog.confirm({
      content: hasChanges
        ? t('messages.trade.confirmDiscontinueUnsaved')
        : t('messages.trade.confirmDiscontinue'),
      okText: t('messages.dialog.confirm'),
      cancelText: t('messages.dialog.cancel'),
      onOk: () => {
        cancelApplication
          .mutateAsync({ kind: 'sale', id, reason: reason.trim() })
          .then(() => {
            toast.success(t('messages.trade.saleSaved'));
            onSaved();
          })
          .catch((error: unknown) => toast.error(errorMessage(error)));
      },
    });
  };

  const handleSubmit = async () => {
    if (detail && discontinuing) {
      handleDiscontinue(detail.srvcAplyId);
      return;
    }
    if (!validate()) return;
    try {
      await (detail ? handleEdit(detail) : handleRegister());
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const handleRequestApproval = () => {
    if (hasChanges) toast.info(t('messages.trade.saveBeforeApproval'));
    else setSub('request');
  };

  // ── Stepper ─────────────────────────────────────────────────────────────────
  const stepBadges: ({ color: StatusBadgeColor; text: string } | null)[] = [
    { color: 'green', text: t('trade.saleApplication.detail.stepStatus.received') },
    documentsComplete
      ? { color: 'green', text: t('trade.saleApplication.detail.stepStatus.received') }
      : {
          color: 'orange',
          text: isEdit
            ? t('trade.saleApplication.form.notReceivedCount', { count: missingCount })
            : t('trade.saleApplication.detail.stepStatus.notReceived'),
        },
    current === 2
      ? {
          color: approvalKey === 'rejected' ? 'red' : 'gray',
          text: t(`trade.saleApplication.detail.approvalStates.${approvalKey ?? 'notRequested'}`),
        }
      : null,
    null,
  ];

  /** Discontinuing happens in the Application block, so that block is the active one meanwhile. */
  const blockPhaseOf = (index: number): Phase => {
    if (!discontinuing) return phaseOf(index);
    if (index === 0) return 'current';
    return index === current ? 'next' : phaseOf(index);
  };
  const blockTitle = (index: 0 | 1 | 2 | 3, action?: ReactNode) => (
    <BlockTitle
      phase={blockPhaseOf(index)}
      number={index + 1}
      title={t(`trade.saleApplication.detail.steps.${STEPS[index]}`)}
      subtitle={t(`trade.saleApplication.detail.blockSubtitles.${STEPS[index]}`)}
      action={action}
      blockRef={
        index === 2 && focusStaff
          ? (el) => {
              if (!el || el.dataset.focused) return;
              el.dataset.focused = 'true';
              window.setTimeout(() => el.scrollIntoView({ block: 'start' }), 300);
            }
          : undefined
      }
    />
  );

  // ── Sale information: one row per application (its NPL or its LOT) ──────────
  const saleRows: SaleRow[] = linked ? [linked.lot ?? linked.npls[0]] : [];
  const saleColumns: TableColumnsType<SaleRow> = [
    {
      title: linked?.lot
        ? t('trade.saleApplication.detail.details.lotCode')
        : t('trade.common.nplCode'),
      dataIndex: 'code',
      width: 170,
    },
    {
      title: linked?.lot
        ? t('trade.saleApplication.detail.details.lotName')
        : t('trade.common.nplName'),
      dataIndex: 'name',
      width: 230,
      render: (v?: string) => v || '-',
    },
    {
      title: t('trade.saleApplication.detail.details.outstandingPrincipal'),
      key: 'principal',
      width: 240,
      align: 'right',
      render: () => formatMoney(linked?.principal, linked?.currency),
    },
    {
      title: (
        <label htmlFor={priceId}>
          {linked?.lot
            ? t('trade.saleApplication.detail.details.askingPriceLot')
            : t('trade.common.askingPrice')}
          <em className={styles.required}> *</em>
        </label>
      ),
      key: 'price',
      width: 326,
      align: 'right',
      render: () => (
        <div className={styles.priceCell}>
          <TextInput
            id={priceId}
            inputMode="decimal"
            maxLength={24}
            disabled={!canUpdate}
            status={priceError ? 'error' : undefined}
            value={formatTypedMoney(price, crncCd)}
            onChange={(e) => {
              setPrice(parseMoney(e.target.value, crncCd));
              clearError('price');
            }}
          />
          {priceError && (
            <div className={styles.error} role="alert">
              {priceError}
            </div>
          )}
        </div>
      ),
    },
    {
      title: t('trade.saleApplication.detail.details.discountRate'),
      key: 'rate',
      width: 170,
      align: 'right',
      render: () => (priceExceeds ? '-' : formatRate(sale.discountRate)),
    },
  ];

  const linkedSummary = [
    linked?.lot && t('trade.saleApplication.detail.details.countLot', { count: 1 }),
    linked?.npls.length === 1
      ? t('trade.saleApplication.detail.details.countNpl', { count: 1 })
      : t('trade.saleApplication.detail.details.countNpls', { count: linked?.npls.length ?? 0 }),
    linked &&
      t('trade.saleApplication.detail.details.countCollateral', { count: linkedCollaterals }),
  ]
    .filter(Boolean)
    .join(', ');

  const clearLabel = t('trade.saleApplication.form.clear');
  const memberPlaceholder = t('trade.saleApplication.form.filledOnMember');
  const addressPlaceholder = t('trade.saleApplication.form.selectOnMember');
  const storedFiles = detail?.files ?? [];

  return (
    <>
      <Popup
        open
        width={1200}
        className={styles.popup}
        title={title}
        footerAlign="right"
        mask={{ closable: false }}
        onCancel={onClose}
        cancelText={t('messages.dialog.cancel')}
        onConfirm={() => void handleSubmit()}
        confirmText={isEdit ? t('trade.common.save') : t('trade.common.register')}
        confirmLoading={saving}
        confirmDisabled={saving || (!!target && linkedQuery.isFetching)}
      >
        <div className={styles.content}>
          <div className={styles.titleRow}>
            <h2>{title}</h2>
            {isEdit && (
              <ActionButton
                intent="quaternary"
                appearance="outlined"
                onClick={() => setSub('history')}
              >
                {t('trade.saleApplication.detail.viewHistory')}
              </ActionButton>
            )}
          </div>

          {/* 1. Application Summary */}
          <div className={styles.summary}>
            <div>
              <span>{t('trade.common.applicationNo')}</span>
              <strong>
                {detail
                  ? applicationNo(detail)
                  : t('trade.saleApplication.form.issuedOnRegistration')}
              </strong>
              <div className={styles.badges}>
                {statusBadge}
                <StatusBadge>{channel}</StatusBadge>
              </div>
            </div>
            <div>
              <span>{t('trade.common.applicant')}</span>
              <strong>{applicant || '-'}</strong>
              {applicant && memberTypeText && <small>{memberTypeText}</small>}
            </div>
            <div>
              <span>{t('trade.common.askingPrice')}</span>
              <strong>
                {amount === undefined ? '-' : `${formatMoney(amount, crncCd)} ${crncCd}`}
              </strong>
            </div>
            <div>
              <span>{t('trade.application.board.applicationDate')}</span>
              <strong>{formatDateDash(detail?.srvcAplyDmy)}</strong>
            </div>
            <div>
              <span>{t('trade.common.receiver')}</span>
              <strong>{(isEdit ? detail.rcptEmpNm : me?.usrNm) || '-'}</strong>
              {detail?.rcptDt && (
                <small>
                  {t('trade.saleApplication.form.receivedOn', {
                    date: formatDateDash(detail.rcptDt),
                  })}
                </small>
              )}
            </div>
          </div>

          <ol className={styles.stepper}>
            {STEPS.map((step, index) => {
              const badge = stepBadges[index];
              return (
                <li
                  key={step}
                  data-phase={phaseOf(index)}
                  aria-current={index === current ? 'step' : undefined}
                >
                  <div className={styles.stepHead}>
                    <StepCircle phase={phaseOf(index)} number={index + 1} />
                    <strong>{t(`trade.saleApplication.detail.steps.${step}`)}</strong>
                  </div>
                  <div className={styles.stepDoc}>
                    <span>{t(`trade.saleApplication.detail.stepDocs.${step}`)}</span>
                    {badge && <StatusBadge color={badge.color}>{badge.text}</StatusBadge>}
                  </div>
                </li>
              );
            })}
          </ol>

          {/* 2. Application */}
          {blockTitle(
            0,
            isEdit &&
              can('CANCEL') &&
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
                  {t('trade.saleApplication.form.cancelDiscontinuation')}
                </ActionButton>
              ) : (
                <ActionButton
                  intent="danger"
                  appearance="outlined"
                  onClick={() => setDiscontinuing(true)}
                >
                  {t('trade.saleApplication.form.discontinue')}
                </ActionButton>
              )),
          )}
          <div className={styles.table}>
            <div className={styles.row}>
              {isEdit && (
                <Field label={t('trade.common.applicationStatus')}>
                  <div>{statusBadge || '-'}</div>
                </Field>
              )}
              <Field label={t('trade.common.applicationChannel')}>{channel}</Field>
            </div>
            <div className={styles.row}>
              <Field label={t('trade.saleApplication.detail.contractType')}>
                <div className={styles.contractType}>
                  <AppRadio.Group
                    value={ctrtKndCd}
                    disabled={!canUpdate}
                    options={[
                      { label: t('trade.saleApplication.detail.contractTypes.MDT'), value: 'MDT' },
                      {
                        label: t('trade.saleApplication.detail.contractTypes.BASE_ANX'),
                        value: 'BASE_ANX',
                      },
                    ]}
                    onChange={(e) => {
                      setCtrtKndCd(e.target.value as ContractKind);
                      clearError('baseCtrt');
                    }}
                  />
                  <div className={styles.masterAgreement}>
                    <TextInput
                      aria-label={t('trade.saleApplication.detail.masterAgreementNo')}
                      placeholder={t('trade.saleApplication.form.masterAgreementPlaceholder')}
                      maxLength={MAX_AGREEMENT_NO}
                      disabled={!canUpdate || ctrtKndCd !== 'BASE_ANX'}
                      status={errors.baseCtrt ? 'error' : undefined}
                      value={ctrtKndCd === 'BASE_ANX' ? baseCtrtNo : ''}
                      onChange={(e) => {
                        setBaseCtrtNo(e.target.value);
                        clearError('baseCtrt');
                      }}
                    />
                    {errors.baseCtrt && (
                      <div className={styles.error} role="alert">
                        {errors.baseCtrt}
                      </div>
                    )}
                  </div>
                </div>
              </Field>
            </div>
            {discontinuing && (
              <div className={styles.row}>
                <Field
                  label={t('trade.saleApplication.detail.discontinuationReason')}
                  required
                  error={errors.reason}
                >
                  <LimitedTextArea
                    label={t('trade.saleApplication.detail.discontinuationReason')}
                    rows={7}
                    placeholder={t('trade.saleApplication.form.reasonPlaceholder')}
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

          {/* 3. Required Documents Check */}
          {blockTitle(1)}
          <div className={styles.table}>
            <div className={styles.row}>
              <Field label={t('trade.saleApplication.form.receivedDocuments')}>
                <div className={styles.documents}>
                  {documents.map(({ docTypCd, docTypNm }) => (
                    <AppCheckbox
                      key={docTypCd}
                      checked={received.has(docTypCd)}
                      disabled={!canDocuments}
                      onChange={(e) => {
                        const next = new Set(received);
                        if (e.target.checked) next.add(docTypCd);
                        else next.delete(docTypCd);
                        setReceived(next);
                        clearError('staff');
                      }}
                    >
                      {docTypNm}
                    </AppCheckbox>
                  ))}
                </div>
                {!canDocuments && (
                  <div className={styles.hint}>{t('messages.trade.documentsByStaffOnly')}</div>
                )}
              </Field>
            </div>
            {!documentsComplete && (
              <div className={styles.row}>
                <Field label={t('trade.saleApplication.form.supplementRequest')}>
                  <LimitedTextArea
                    label={t('trade.saleApplication.form.supplementRequest')}
                    rows={2}
                    placeholder={t('trade.saleApplication.form.supplementPlaceholder')}
                    value={note}
                    disabled={!canDocuments}
                    onChange={(value) => {
                      setNote(value);
                      clearError('staff');
                    }}
                  />
                </Field>
              </div>
            )}
          </div>

          {/* 4. Acceptance Approval */}
          {blockTitle(
            2,
            isEdit && (detail.srvcPrcsSttsCd === 'DCOK' || approvalKey === 'rejected') && (
              <ActionButton
                intent="quaternary"
                appearance="outlined"
                disabled={approvalKey === 'inApproval' || !can('REQUEST_APPROVAL')}
                onClick={handleRequestApproval}
              >
                {t('trade.saleApplication.detail.requestApproval')}
              </ActionButton>
            ),
          )}
          <div className={styles.table}>
            <div className={styles.row}>
              <Field label={t('trade.saleApplication.detail.staffInCharge')} error={errors.staff}>
                <PickInput
                  label={t('trade.saleApplication.detail.staffInCharge')}
                  placeholder={t('trade.saleApplication.form.selectStaff')}
                  value={staff?.name}
                  disabled={!canStaff}
                  invalid={!!errors.staff}
                  clearLabel={clearLabel}
                  onOpen={() => setSub('staff')}
                  // An assigned application always keeps a staff in charge.
                  onClear={detail?.tkcgEmpNo ? undefined : () => setStaff(null)}
                />
              </Field>
              <Field label={t('trade.saleApplication.detail.approver')}>
                <PickInput
                  label={t('trade.saleApplication.detail.approver')}
                  placeholder={t('trade.saleApplication.form.selectApprover')}
                  value={approver?.name}
                  disabled={!canUpdate}
                  clearLabel={clearLabel}
                  onOpen={() => setSub('approver')}
                  // The server keeps the stored approver when none is sent.
                  onClear={detail?.approverEmpNo ? undefined : () => setApprover(null)}
                />
              </Field>
            </div>
            {isEdit && (
              <div className={styles.row}>
                <Field label={t('trade.saleApplication.detail.approvalStatus')}>
                  {approvalKey ? (
                    <div>
                      <StatusBadge color={approvalKey === 'rejected' ? 'red' : 'gray'}>
                        {t(`trade.saleApplication.detail.approvalStates.${approvalKey}`)}
                      </StatusBadge>
                    </div>
                  ) : (
                    '-'
                  )}
                </Field>
                <Field label={t('trade.common.approvalDate')}>
                  {approverStep?.status === 'APPROVED'
                    ? formatDateDash(approverStep.processedAt)
                    : '-'}
                </Field>
              </div>
            )}
            {approvalKey === 'rejected' && (
              <div className={styles.row}>
                <Field label={t('trade.saleApplication.detail.rejectionReason')}>
                  {detail?.rjctRsnCn || approverStep?.comment || '-'}
                </Field>
              </div>
            )}
          </div>

          {blockTitle(3)}

          {/* 5. Application Details */}
          <BlockTitle
            phase="next"
            title={t('trade.saleApplication.detail.details.title')}
            action={
              isEdit && (
                <ActionButton
                  intent="quaternary"
                  appearance="outlined"
                  onClick={() => setSub('form')}
                >
                  {t('trade.saleApplication.detail.details.viewApplication')}
                </ActionButton>
              )
            }
          />

          {/* 6. AI OCR Auto-fill: offline only */}
          {offline && canUpdate && (
            <div className={styles.ocr}>
              <OcrAutoFill
                confirmReplace={false}
                unavailableMessage={t('messages.trade.saleOcrUnavailable')}
                onAttach={(files) => setPendingFiles((prev) => [...prev, ...files])}
                {...ocr}
              />
              {storedFiles.length + pendingFiles.length > 0 && (
                <ul
                  className={styles.files}
                  aria-label={t('trade.saleApplication.form.attachedDocuments')}
                >
                  {storedFiles.map((file) => (
                    <li key={`${file.fileUnqId}-${file.fileSeq}`}>{file.fileNm}</li>
                  ))}
                  {pendingFiles.map((file, index) => (
                    <li key={`${file.name}-${file.lastModified}-${index}`}>
                      {file.name}{' '}
                      <span className={styles.sub}>
                        ({t('trade.saleApplication.form.pendingFile')})
                      </span>
                      <ActionButton
                        intent="text"
                        onClick={() =>
                          setPendingFiles((prev) => prev.filter((_, i) => i !== index))
                        }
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
            <h4>{t('trade.saleApplication.detail.details.applicantInformation')}</h4>
            {isEdit ? (
              <div className={styles.table}>
                <div className={styles.row}>
                  <Field label={t('trade.saleApplication.detail.details.name')}>
                    {applicant || '-'}
                  </Field>
                  <Field label={t('trade.common.memberCode')}>
                    <span>
                      {detail.mbrNo || '-'} <span className={styles.sub}>{memberTypeText}</span>
                    </span>
                  </Field>
                </div>
                <div className={styles.row}>
                  <Field label={t('trade.saleApplication.detail.details.phone')}>
                    {member?.telno || '-'}
                  </Field>
                  <Field label={t('trade.saleApplication.detail.details.address')}>
                    {[member?.daddr, member?.distNm, member?.mctpvNm].filter(Boolean).join(', ') ||
                      '-'}
                  </Field>
                </div>
              </div>
            ) : (
              <div className={styles.table}>
                <div className={styles.row}>
                  <Field label={t('trade.saleApplication.detail.details.name')}>
                    <TextInput disabled placeholder={memberPlaceholder} value={applicant} />
                  </Field>
                  <Field label={t('trade.common.memberCode')} required error={errors.member}>
                    <div className={styles.memberPick}>
                      <PickInput
                        label={t('trade.common.memberCode')}
                        placeholder={t('trade.saleApplication.form.memberPlaceholder')}
                        value={mbrNo ?? undefined}
                        invalid={!!errors.member}
                        clearLabel={clearLabel}
                        onOpen={() => setSub('member')}
                        onClear={() => setMbrNo(null)}
                      />
                      {memberTypeText && <span className={styles.sub}>{memberTypeText}</span>}
                    </div>
                  </Field>
                </div>
                <div className={styles.row}>
                  <Field label={t('trade.saleApplication.detail.details.phone')}>
                    <TextInput
                      disabled
                      placeholder={memberPlaceholder}
                      value={member?.telno ?? ''}
                    />
                  </Field>
                </div>
                <div className={styles.row}>
                  <Field label={t('trade.saleApplication.detail.details.address')}>
                    <div className={styles.address}>
                      <AppSelect
                        disabled
                        placeholder={addressPlaceholder}
                        value={member?.mctpvNm || undefined}
                      />
                      <AppSelect
                        disabled
                        placeholder={addressPlaceholder}
                        value={member?.distNm || undefined}
                      />
                      <TextInput
                        disabled
                        placeholder={memberPlaceholder}
                        value={member?.daddr ?? ''}
                      />
                    </div>
                  </Field>
                </div>
              </div>
            )}
          </section>

          <section>
            <h4>{t('trade.saleApplication.detail.details.otherInformation')}</h4>
            <div className={styles.table}>
              <div className={styles.row}>
                <Field label={t('trade.common.currency')}>
                  <AppRadio.Group
                    value={crncCd}
                    disabled={!offline || !canUpdate}
                    options={['VND', 'USD']}
                    onChange={(e) => {
                      setCrncCd(e.target.value as SaleCurrency);
                      // VND has no decimals.
                      setPrice((prev) => prev.split('.')[0]);
                    }}
                  />
                </Field>
              </div>
            </div>
          </section>

          <section>
            <div className={styles.sectionHead}>
              <h4>{t('trade.saleApplication.detail.details.targetNpls')}</h4>
              {!isEdit && (
                <ActionButton
                  intent="quaternary"
                  appearance="outlined"
                  onClick={() => setSub('npl')}
                >
                  {t('trade.saleApplication.form.linkNpl')}
                </ActionButton>
              )}
            </div>
            <div className={styles.linkedTitle}>
              {t('trade.saleApplication.detail.details.linkedNpls', { summary: linkedSummary })}
            </div>
            {linked ? (
              <>
                {linked.lot && (
                  <div className={styles.lotHead}>
                    <StatusBadge>{t('trade.saleApplication.detail.details.lot')}</StatusBadge>
                    <strong>{linked.lot.code}</strong>
                    <span>{linked.lot.name || '-'}</span>
                    <span className={styles.sub}>
                      {t('trade.saleApplication.detail.details.countNpls', {
                        count: linked.npls.length,
                      })}
                    </span>
                    <span className={styles.nplAmounts}>
                      <span>
                        <span className={styles.sub}>
                          {t('trade.saleApplication.detail.details.outstandingPrincipal')}
                        </span>{' '}
                        <strong>{formatMoney(linked.principal, linked.currency)}</strong>
                      </span>
                    </span>
                  </div>
                )}
                {linked.npls.map((npl) => (
                  <LinkedNplCard key={npl.code} npl={npl} single={!linked.lot} />
                ))}
              </>
            ) : (
              <div className={styles.empty}>
                {/* Details not loaded or refused: the pick itself is still valid. */}
                {target?.label ?? t('trade.saleApplication.detail.details.noLinkedNpls')}
              </div>
            )}
            {errors.target && (
              <div className={styles.error} role="alert">
                {errors.target}
              </div>
            )}
          </section>

          <section className="table-empty-plain">
            <h4>{t('trade.saleApplication.detail.details.saleInformation')}</h4>
            <DataTable<SaleRow>
              className={styles.saleTable}
              rowKey="code"
              columns={saleColumns}
              dataSource={saleRows}
              locale={{ emptyText: t('trade.saleApplication.detail.details.noLinkedNpls') }}
            />
            <div className={`${styles.table} ${styles.feeTable}`}>
              <div className={styles.row}>
                <Field label={t('trade.saleApplication.detail.details.estimatedFee')}>
                  <span>{feeText}</span>
                  <span className={styles.feeNote}>
                    ⓘ {t('trade.saleApplication.detail.details.feeNote')}
                  </span>
                </Field>
              </div>
            </div>
          </section>
        </div>
      </Popup>

      {sub === 'history' && detail && (
        <ApplicationHistory kind="sale" detail={detail} onClose={() => setSub(null)} />
      )}
      {sub === 'form' && detail && (
        <ApplicationFormPopup srvcAplyId={detail.srvcAplyId} onClose={() => setSub(null)} />
      )}
      {sub === 'member' && (
        <MemberSearchPopup
          filter={FULL_MEMBERS}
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
          kind="sale"
          onClose={() => setSub(null)}
          onSelect={(picked) => {
            setTarget(targetOf(picked));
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
            atrzHstryId: detail?.atrzHstryId,
          }}
          onClose={() => setSub(null)}
          onSelect={(employee) => {
            const person = { no: employee.empNo, name: employee.empNm };
            if (sub === 'staff') {
              setStaff(person);
              clearError('staff');
              if (!isEdit && !isMe(person)) {
                setReceived(new Set());
                setNote('');
              }
            } else {
              setApprover(person);
            }
            setSub(null);
          }}
        />
      )}
      {sub === 'request' && detail && (
        <SaleApprovalRequest detail={detail} onClose={() => setSub(null)} onSent={onSaved} />
      )}
    </>
  );
}
