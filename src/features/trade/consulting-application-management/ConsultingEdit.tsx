import { useState, type ReactNode } from 'react';
import Popup from '@/components/common/popup/Popup';
import StatusBadge from '@/components/common/badge/StatusBadge';
import ConsultingDocuments from './ConsultingDocuments';
import { useConsultingDocuments } from './use-consulting-documents';
import AppRadio from '@/components/inputs/AppRadio';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import TextArea from '@/components/inputs/TextArea';
import { useApiQuery } from '@/hooks/use-api-query';
import { useNotify } from '@/hooks/use-notify';
import { formatDateTime, formatDmy } from '@/utils/date-format';
import { errorMessage } from '@/utils/system-utils';
import {
  applicationNo,
  consultingFeeItems,
  consultingFeeEstimate,
  tradeProcessCode,
  type TradeApplicationDetail,
  type SaveTradeApplicationRequest,
  getConsultingEditForm,
} from '@/api/trade/trade-api';
import EmployeeSearchPopup, {
  type PickedEmployee,
} from '@/features/approval/_shared/EmployeeSearchPopup';
import {
  useCancelApplication,
  useCheckApplicationDocuments,
} from '../_shared/use-trade-application-actions';
import { useSaveTradeApplication } from '../_shared/use-trade-application-form';
import {
  useChangeTradeApplicationOfficer,
  useReceiptTradeApplication,
} from '../_shared/use-trade-applications';
import ViewConsultingApplication from './ViewConsultingApplication';
import ConsultingApproval from './ConsultingApproval';
import ConsultingContact from './ConsultingContact';
import { contactError, type Contact } from './contact';
import { memberTypes, itemName, approvalLabel, feeText } from './consulting-display';
import OcrAutoFill from '@/features/npl/_shared/OcrAutoFill';
import { useUploadFormScans } from '../_shared/use-trade-application-form';
import { Field, Lookup } from './ConsultingFields';
import { ConsultingTargets } from './ConsultingTargets';
import ConsultingHistory from './ConsultingHistory';
import { steps, consultingTypes } from './filters';
import { progress } from './columns';
import s from './register.module.scss';
import e from './edit.module.scss';

const title = 'Edit Consulting Application';
const date = (value?: string) => formatDateTime(value).split(' ')[0].replaceAll('/', '-');
type Dialog = 'request' | 'history' | 'view' | 'staff' | 'approver' | 'confirm' | null;
interface Props {
  detail: TradeApplicationDetail;
  discontinue: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export default function ConsultingEdit(props: Props) {
  const d = props.detail;
  const [directStop, setDirectStop] = useState(props.discontinue);
  const load =
    d.aplyPathCd === 'MANL' &&
    !directStop &&
    (!d.availableActions || d.availableActions.includes('UPDATE'));
  const { data, isLoading, isError } = useApiQuery(
    ['consulting', 'edit-form', d.srvcAplyId],
    () => getConsultingEditForm(d.srvcAplyId),
    { enabled: load, gcTime: 0, staleTime: Infinity, retry: false, refetchOnWindowFocus: false },
  );
  if (load && (isLoading || isError || !data))
    return (
      <Popup open title={title} width={480} onCancel={props.onClose} cancelText="Cancel">
        {isLoading ? 'Loading…' : 'Unable to load the application for editing.'}
      </Popup>
    );
  return (
    <EditForm
      {...props}
      discontinue={directStop}
      onResume={() => setDirectStop(false)}
      detail={load && data ? data : d}
    />
  );
}
function EditForm({
  detail: d,
  discontinue,
  onResume,
  onClose,
  onSaved,
}: Props & { onResume: () => void }) {
  const [contact, setContact] = useState<Contact>({});
  const [files, setFiles] = useState<File[]>([]);
  const upload = useUploadFormScans();
  const offline = d.aplyPathCd === 'MANL';
  const [stop, setStop] = useState(discontinue);
  const [reason, setReason] = useState('');
  const [inquiry, setInquiry] = useState(d.srcInqryPstNo ?? '');
  const [staff, setStaff] = useState<PickedEmployee>();
  const [approver, setApprover] = useState<PickedEmployee>();
  const [currency, setCurrency] = useState(d.crncCd || 'VND');
  const [fee, setFee] = useState(d.feeMngId || '');
  const [purpose, setPurpose] = useState(d.cnsltDmndPrpsCn ?? '');
  const [dialog, setDialog] = useState<Dialog>(null);
  const close = () => setDialog(null);
  const documents = useConsultingDocuments(d);
  const { changed, request } = documents;
  const can = (key: string) =>
    d.availableActions ? d.availableActions.includes(key) : d.availableAction === key;
  const pendingApproval = d.approvalStage === 'IN_APPROVAL';
  const closed =
    d.approvalStage === 'APPROVED' ||
    d.approvalStage === 'CANCELLED' ||
    d.srvcPrcsSttsCd === 'CMPL' ||
    d.srvcPrcsSttsCd === 'CNCL';
  const canStop = !closed && !pendingApproval && (!d.availableActions || can('CANCEL'));
  const editable =
    !stop &&
    !closed &&
    !pendingApproval &&
    (!d.availableActions || can('UPDATE')) &&
    !(discontinue && offline);
  const showRequest =
    !stop &&
    !closed &&
    (pendingApproval || d.approvalStage === 'REJECTED' || d.srvcPrcsSttsCd === 'DCOK');
  const canAssign = editable && (can('CHANGE_OFFICER') || can('RECEIVE'));
  const { toast } = useNotify();
  const target = { kind: 'consulting', id: d.srvcAplyId } as const;
  const save = useSaveTradeApplication(),
    cancel = useCancelApplication(),
    check = useCheckApplicationDocuments(),
    change = useChangeTradeApplicationOfficer(),
    receive = useReceiptTradeApplication();
  const busy = [save, cancel, check, change, receive, upload].some((m) => m.isPending);
  const { data: items } = useApiQuery(['consulting', 'fee-items'], consultingFeeItems);
  const options = (items ?? []).map((i) => ({ label: itemName(i.name), value: i.feeId }));
  if (d.feeMngId && !options.some((o) => o.value === d.feeMngId))
    options.unshift({ value: d.feeMngId, label: itemName(d.feeArtclNm || d.feeMngId) });
  const { data: estimate } = useApiQuery(
    ['consulting', 'fee-estimate', fee, currency],
    () => consultingFeeEstimate(fee, currency),
    { enabled: !!fee },
  );
  const { status } = progress(d);
  const badge = status ? (
    <StatusBadge className={e.badge} variant="filled" color={status[1]}>
      {status[0]}
    </StatusBadge>
  ) : (
    '-'
  );
  const type = d.cnsltTyCd ? consultingTypes[d.cnsltTyCd] : d.cnsltTyNm || '-';
  const memberType = memberTypes[d.mbrTypeCd || ''];
  const active = stop
    ? 1
    : d.srvcPrcsSttsCd === 'CMPL' || d.approvalStage === 'APPROVED'
      ? 4
      : showRequest
        ? 3
        : d.srvcPrcsSttsCd === 'RCPT'
          ? 1
          : 2;
  const state = (step: number) =>
    step === active ? 'active' : step < active ? 'done' : step === 4 ? 'disabled' : 'future';
  const number = (step: number) => <span className={s.number}>{step < active ? '✓' : step}</span>;
  const heading = (step: number, action?: ReactNode) => (
    <div className={s.heading} data-state={state(step)}>
      {number(step)}
      {steps[step - 1][0]}
      <small>{steps[step - 1][1]}</small>
      {action}
    </div>
  );
  const body: SaveTradeApplicationRequest = offline ? { ...contact } : {};
  if (inquiry.trim() !== (d.srcInqryPstNo ?? '')) body.srcInqryPstNo = inquiry.trim();
  if (fee && fee !== d.feeMngId) body.feeMngId = fee;
  if (purpose.trim() !== (d.cnsltDmndPrpsCn ?? '').trim()) body.cnsltDmndPrpsCn = purpose.trim();
  if (currency !== (d.crncCd || 'VND') && (currency === 'VND' || currency === 'USD'))
    body.crncCd = currency;
  if (approver && approver.empNo !== d.approverEmpNo) body.approverEmpNo = approver.empNo;
  const officerChanged = staff && staff.empNo !== d.tkcgEmpNo;
  const fieldsChanged = Object.keys(body).length > 0 || files.length > 0;
  const dirty = fieldsChanged || changed || officerChanged;
  const approval = approvalLabel(d);
  const submit = async () => {
    if (stop) {
      if (!reason.trim()) return toast.error('E02: Enter the discontinuation reason.');
      if (dialog !== 'confirm') {
        setDialog('confirm');
        return;
      }
    } else {
      if (!editable) return;
      const invalid = contactError(contact);
      if (invalid) return toast.error(invalid);
      if (!dirty) return toast.info('No changes to save.');
      if (fieldsChanged && (!fee || !purpose.trim()))
        return toast.error('E02: Select a consulting item and enter the consulting purpose.');
      if ((changed || officerChanged) && dialog !== 'confirm') {
        setDialog('confirm');
        return;
      }
    }
    let wrote = false;
    try {
      if (stop) {
        await cancel.mutateAsync({ ...target, reason: reason.trim() });
      } else {
        if (fieldsChanged) {
          let bodyToSave = body;
          if (files.length && offline) {
            const group = await upload.mutateAsync({
              kind: 'consulting',
              files,
              fileUnqId: d.esntlDcmntScnFile,
            });
            bodyToSave = { ...body, scanFileId: group.fileUnqId };
          }
          await save.mutateAsync({ ...target, body: bodyToSave });
          wrote = true;
        }
        if (changed && !can('RECEIVE')) {
          await check.mutateAsync({ ...target, ...request });
          wrote = true;
        }
        if (officerChanged && canAssign) {
          await (can('RECEIVE') ? receive : change).mutateAsync({
            ...target,
            tkcgEmpNo: staff.empNo,
          });
          wrote = true;
        }
        if (changed && can('RECEIVE')) await check.mutateAsync({ ...target, ...request });
      }
      toast.success(stop ? 'Application discontinued.' : 'Application saved.');
      onSaved();
    } catch (error) {
      close();
      toast.error(
        (wrote ? 'Some changes were saved. Reload before retrying. ' : '') + errorMessage(error),
      );
      if (wrote) onSaved();
    }
  };
  return (
    <Popup
      open
      width={1200}
      title={title}
      className={s.modal}
      footerAlign="right"
      cancelText="Cancel"
      confirmText="Save"
      confirmLoading={busy}
      confirmDisabled={stop ? !canStop : !editable}
      onCancel={onClose}
      onConfirm={() => void submit()}
    >
      <div className={s.content}>
        <div className={e.title}>
          <h2>{title}</h2>
          <button className={s.button} onClick={() => setDialog('history')}>
            View History
          </button>
        </div>
        <div className={s.summary}>
          <div>
            Application No.<strong>{applicationNo(d)}</strong>
            {badge}
            <StatusBadge>{d.aplyPathCd === 'WEB' ? 'Online' : 'Offline'}</StatusBadge>
          </div>
          <div>
            Applicant<strong>{d.mbrNm || '-'}</strong>
            {memberType}
          </div>
          <div>
            Consulting Type<strong>{type}</strong>
            {options.find((o) => o.value === fee)?.label || d.feeArtclNm}
          </div>
          <div>
            Application Date<strong>{formatDmy(d.srvcAplyDmy).replaceAll('/', '-')}</strong>
          </div>
          <div>
            Receiver<strong>{d.rcptEmpNm || '-'}</strong>
            {d.rcptDt && 'Received ' + date(d.rcptDt)}
          </div>
        </div>
        <div className={s.steps}>
          {steps.map(([name, , doc], i) => (
            <div key={name} data-state={state(i + 1)}>
              <strong>
                {number(i + 1)}
                {name}
              </strong>
              <div>
                {doc}
                {i === 0 && <StatusBadge color="green">Received</StatusBadge>}
                {i === 2 && approval !== '-' && (
                  <StatusBadge
                    color={
                      d.approvalStage === 'REJECTED'
                        ? 'red'
                        : d.approvalStage === 'APPROVED'
                          ? 'green'
                          : 'gray'
                    }
                  >
                    {approval}
                  </StatusBadge>
                )}
                {i === 3 && d.srvcCtrtNo && <StatusBadge color="green">Created</StatusBadge>}
                {i === 1 &&
                  (request.complete ? (
                    <StatusBadge color="green">Received</StatusBadge>
                  ) : (
                    <StatusBadge color="orange">Not Received ({documents.missing})</StatusBadge>
                  ))}
              </div>
            </div>
          ))}
        </div>
        {heading(
          1,
          canStop && (
            <button
              className={stop ? s.button : e.danger}
              onClick={() => {
                if (stop) {
                  setReason('');
                  if (discontinue) onResume();
                }
                setStop(!stop);
              }}
            >
              {stop ? 'Cancel Discontinuation' : 'Discontinue Application'}
            </button>
          ),
        )}
        <div className={s.grid}>
          <div className={s.pair}>
            <Field label="Application Status">{badge}</Field>
            <Field label="Consulting Type">{type}</Field>
          </div>
          {stop ? (
            <Field label="Discontinuation Reason" required>
              <TextArea
                className={e.reason}
                placeholder="Enter the discontinuation reason (maximum 1000 characters)"
                value={reason}
                maxLength={1000}
                onChange={(ev) => setReason(ev.target.value)}
              />
              <div className={s.supplementCount}>{reason.length}/1000</div>
            </Field>
          ) : (
            <Field label="Linked Direct Inquiry">
              <TextInput
                disabled={!editable}
                value={inquiry}
                maxLength={20}
                placeholder="Enter inquiry no."
                onChange={(ev) => setInquiry(ev.target.value)}
              />
            </Field>
          )}
        </div>
        {heading(2)}
        <ConsultingDocuments state={documents} disabled={!editable || busy} />
        {heading(
          3,
          showRequest && (
            <button
              className={s.button}
              disabled={pendingApproval || !can('REQUEST_APPROVAL') || busy}
              onClick={() => {
                if (dirty) return toast.info('Save changes before requesting approval.');
                setDialog('request');
              }}
            >
              Request Approval
            </button>
          ),
        )}
        <div className={s.grid}>
          <div className={s.pair}>
            <Field label="Staff in Charge">
              {canAssign ? (
                <Lookup
                  placeholder="Select staff"
                  value={staff?.empNm || d.tkcgEmpNm}
                  onOpen={() => setDialog('staff')}
                />
              ) : (
                d.tkcgEmpNm || '-'
              )}
            </Field>
            <Field label="Approver">
              {editable ? (
                <Lookup
                  placeholder="Select approver"
                  value={approver?.empNm || d.approverEmpNm}
                  onOpen={() => setDialog('approver')}
                />
              ) : (
                d.approverEmpNm || '-'
              )}
            </Field>
          </div>
          <div className={s.pair}>
            <Field label="Approval Status">{approval}</Field>
            <Field label="Approval Date">{date(d.aprvDt)}</Field>
          </div>
          {d.approvalStage === 'REJECTED' && (
            <Field label="Rejection Reason">{d.rjctRsnCn || '-'}</Field>
          )}
        </div>
        {heading(4)}
        <div className={s.heading}>
          Application Details (Customer Application)
          <button className={s.button} onClick={() => setDialog('view')}>
            View Application
          </button>
        </div>
        {offline && editable && (
          <>
            <OcrAutoFill
              confirmReplace={false}
              unavailableMessage="OCR is unavailable. Enter the values manually. Files will be uploaded on save."
              onAttach={(selected) => setFiles((prev) => [...prev, ...selected])}
            />
            {!!files.length && (
              <div>
                {files.map((f, i) => (
                  <button
                    key={i}
                    type="button"
                    className={s.button}
                    onClick={() => setFiles((prev) => prev.filter((_, idx) => idx !== i))}
                  >
                    {f.name} ×
                  </button>
                ))}
              </div>
            )}
          </>
        )}
        <section>
          <h3>Applicant Information</h3>
          <div className={s.grid}>
            <div className={s.pair}>
              <Field label="Individual/Organization Name">{d.mbrNm || '-'}</Field>
              <Field label="Member Code">
                <span>
                  {d.mbrNo} <small>{memberType}</small>
                </span>
              </Field>
            </div>
            <ConsultingContact
              detail={d}
              changes={contact}
              onChange={offline && editable ? setContact : undefined}
            />
          </div>
        </section>
        <section>
          <h3>Other Information</h3>
          <div className={s.grid}>
            <Field label="Currency">
              <AppRadio.Group
                disabled={!editable}
                value={currency}
                onChange={(ev) => setCurrency(ev.target.value)}
              >
                <AppRadio value="VND">VND</AppRadio>
                <AppRadio value="USD">USD</AppRadio>
              </AppRadio.Group>
            </Field>
          </div>
        </section>
        <section>
          <h3>Target NPLs/Collateral</h3>
          <ConsultingTargets npls={d.npls} lot={d.lot} collaterals={d.collaterals} />
        </section>
        <section>
          <h3>Consulting Purpose</h3>
          <div className={s.grid}>
            <Field label="Consulting Item" required>
              <AppSelect
                className={s.item}
                disabled={!editable}
                options={options}
                value={fee || undefined}
                placeholder="Select"
                onChange={setFee}
              />
            </Field>
            <Field label="Estimated Fee">
              {feeText(estimate ?? (fee === d.feeMngId ? d.feeEstimate : undefined))}
            </Field>
            <Field label="Consulting Purpose" required>
              <TextArea
                className={s.purpose}
                readOnly={!editable}
                value={purpose}
                placeholder="Enter"
                maxLength={3000}
                onChange={(ev) => setPurpose(ev.target.value)}
              />
              <div className={s.counter}>{purpose.length} / 3,000</div>
            </Field>
          </div>
        </section>
      </div>
      {dialog === 'history' && <ConsultingHistory id={target.id} onClose={close} />}
      {dialog === 'view' && <ViewConsultingApplication detail={d} onClose={close} />}
      {dialog === 'request' && (
        <ConsultingApproval id={target.id} onClose={close} onSent={onSaved} />
      )}
      {(dialog === 'staff' || dialog === 'approver') && (
        <EmployeeSearchPopup
          title={dialog === 'staff' ? 'Select staff' : 'Select approver'}
          source={{
            type: 'candidates',
            atrzProcCd: tradeProcessCode('consulting', 'RCPT'),
            stpNo: dialog === 'staff' ? 2 : 3,
            atrzHstryId: d.atrzHstryId,
          }}
          onClose={close}
          onSelect={(v) => {
            if (dialog === 'staff') setStaff(v);
            else setApprover(v);
            close();
          }}
        />
      )}
      {dialog === 'confirm' && (
        <Popup
          open
          width={440}
          title={stop ? 'Discontinue Application' : 'Confirm Changes'}
          onCancel={close}
          onConfirm={() => void submit()}
          confirmLoading={busy}
          confirmDanger={stop}
          confirmText={stop ? 'Discontinue' : 'Save'}
        >
          {stop ? (
            'Discontinue this application and close its approval session? Other edits will not be saved.'
          ) : (
            <>
              {changed && (
                <p>
                  {request.complete
                    ? 'Mark documents complete?'
                    : request.missingNote
                      ? 'Request additional documents?'
                      : 'Save the document checklist?'}
                </p>
              )}
              {officerChanged && <p>Assign this application to {staff.empNm}?</p>}
            </>
          )}
        </Popup>
      )}
    </Popup>
  );
}
