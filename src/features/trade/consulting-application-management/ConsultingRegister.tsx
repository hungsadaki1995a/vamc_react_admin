import { useRef, useState } from 'react';
import { CloseOutlined } from '@ant-design/icons';
import { Field, Lookup } from './ConsultingFields';
import { steps } from './filters';
import ConsultingTargetSearch from './ConsultingTargetSearch';
import { memberTypes, itemName, feeText } from './consulting-display';
import type { ConsultingTarget } from '@/api/trade/trade-api';
import { LinkedTarget } from './ConsultingTargets';
import Popup from '@/components/common/popup/Popup';
import StatusBadge from '@/components/common/badge/StatusBadge';
import AppSelect from '@/components/inputs/AppSelect';
import AppRadio from '@/components/inputs/AppRadio';
import ConsultingDocuments from './ConsultingDocuments';
import { useConsultingDocuments } from './use-consulting-documents';
import { useCheckApplicationDocuments } from '../_shared/use-trade-application-actions';
import TextInput from '@/components/inputs/TextInput';
import TextArea from '@/components/inputs/TextArea';
import { useAuthStore } from '@/stores/auth-store';
import { useApiQuery } from '@/hooks/use-api-query';
import { useNotify } from '@/hooks/use-notify';
import {
  consultingFeeEstimate,
  consultingFeeItems,
  getTradeApplication,
  tradeProcessCode,
} from '@/api/trade/trade-api';
import { RECEIPT_OFFICER_STEP } from '@/api/common/approval-api';
import { errorMessage } from '@/utils/system-utils';
import EmployeeSearchPopup, {
  type PickedEmployee,
} from '@/features/approval/_shared/EmployeeSearchPopup';
import OcrAutoFill from '@/features/npl/_shared/OcrAutoFill';
import { MemberSearchPopup } from '../_shared/TradeLookupPopups';
import {
  useMemberLookup,
  useSaveTradeApplication,
  useUploadFormScans,
} from '../_shared/use-trade-application-form';
import { consultingTypes } from './filters';
import s from './register.module.scss';

const title = 'Register Consulting Application';
const auto = 'Filled automatically when a member is selected';
type Picker = 'member' | 'staff' | 'approver' | 'npl' | null;
type StepState = 'active' | 'done' | 'future' | 'disabled';

function Heading({
  step,
  state,
  headingRef,
}: {
  step: number;
  state?: StepState;
  headingRef?: (el: HTMLDivElement | null) => void;
}) {
  const item = steps[step - 1];
  return (
    <div ref={headingRef} className={s.heading} data-step={step} data-state={state}>
      {item ? (
        <>
          <span className={s.number}>{state === 'done' ? '✓' : step}</span>
          {item[0]}
          <small>{item[1]}</small>
        </>
      ) : (
        'Application Details (Customer Application)'
      )}
    </div>
  );
}

export default function ConsultingRegister({ onClose }: { onClose: () => void }) {
  const receiver = useAuthStore((state) => state.user?.usrNm);
  const { toast } = useNotify();
  const [picker, setPicker] = useState<Picker>(null);
  const [selectedType, setType] = useState<keyof typeof consultingTypes>();
  const type = selectedType ?? 'SALE';
  const [inquiry, setInquiry] = useState('');
  const [staff, setStaff] = useState<PickedEmployee>();
  const [approver, setApprover] = useState<PickedEmployee>();
  const [memberNo, setMemberNo] = useState<string | null>(null);
  const [currency, setCurrency] = useState<'VND' | 'USD'>('VND');
  const [target, setTarget] = useState<ConsultingTarget>();
  const [fee, setFee] = useState('');
  const [purpose, setPurpose] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const { data: member } = useMemberLookup(memberNo);
  const name = member?.mbrNm || member?.orgnzNm;
  const items = useApiQuery(['consulting', 'fee-items'], consultingFeeItems);
  const estimate = useApiQuery(
    ['consulting', 'fee-estimate', fee, currency],
    () => consultingFeeEstimate(fee, currency),
    { enabled: !!fee },
  );
  const save = useSaveTradeApplication();
  const upload = useUploadFormScans();
  const documents = useConsultingDocuments();
  const check = useCheckApplicationDocuments();
  const pending = save.isPending || upload.isPending || check.isPending;
  const headingRefs = useRef<Record<number, HTMLDivElement | null>>({});

  // Progress Stepper:
  // Step 1: Consulting Type; Step 2: all required documents checked;
  // Step 3: Staff in Charge & Approver selected; Step 4: required Application Details filled.
  const step1Done = Boolean(type);
  const step2Done = step1Done && documents.request.complete;
  const step3Done = step2Done && Boolean(staff && approver);
  const step4Done = step3Done && Boolean(memberNo && target && fee && purpose.trim());
  const maxStep = step3Done ? 4 : step2Done ? 3 : step1Done ? 2 : 1;

  const [selectedStep, setSelectedStep] = useState(1);
  const [prevMaxStep, setPrevMaxStep] = useState(maxStep);
  if (maxStep !== prevMaxStep) {
    setPrevMaxStep(maxStep);
    setSelectedStep(maxStep);
  }
  const activeStep = Math.min(selectedStep, maxStep);
  const isStepDone = (step: number) =>
    (step === 1 && step1Done) ||
    (step === 2 && step2Done) ||
    (step === 3 && step3Done) ||
    (step === 4 && step4Done);
  const stepState = (step: number): StepState =>
    step === activeStep
      ? 'active'
      : isStepDone(step)
        ? 'done'
        : step === 4 && maxStep < 4
          ? 'disabled'
          : 'future';
  const focusStep = (step: number) => {
    if (step <= maxStep) setSelectedStep(step);
  };
  const selectStep = (step: number) => {
    if (step > maxStep) return;
    setSelectedStep(step);
    headingRefs.current[step]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };
  const bindHeadingRef = (step: number) => (el: HTMLDivElement | null) => {
    headingRefs.current[step] = el;
  };
  const closePicker = () => setPicker(null);
  const submit = async () => {
    if (!memberNo) return toast.error('E02: Select a member.');
    if (!target) return toast.error('E01: Link an NPL or LOT.');
    if (!fee) return toast.error('E02: Select a consulting item.');
    if (!purpose.trim()) return toast.error('E02: Enter the consulting purpose.');
    try {
      const scans = files.length
        ? await upload.mutateAsync({ kind: 'consulting', files })
        : undefined;
      const result = await save.mutateAsync({
        kind: 'consulting',
        id: null,
        body: {
          mbrNo: memberNo,
          cnsltTyCd: type,
          srcInqryPstNo: inquiry.trim() || undefined,
          feeMngId: fee,
          cnsltDmndPrpsCn: purpose.trim(),
          crncCd: currency,
          ...(target.trgtTypeCd === 'LOT'
            ? { bndLotId: target.bndLotId }
            : { bndCd: target.bndCd }),
          aplySttsCd: staff ? 'PRCS' : 'RCPT',
          tkcgEmpNo: staff?.empNo,
          approverEmpNo: approver?.empNo,
          scanFileId: scans?.fileUnqId,
        },
      });
      if (documents.changed) {
        try {
          const id = result.data?.srvcAplyId;
          if (!id) throw new Error('Missing application ID.');
          const detail = await getTradeApplication('consulting', id);
          const checklist = detail.data?.documents;
          if (!detail.success || !checklist?.length)
            throw new Error('Unable to load the document checklist.');
          const { request } = documents.prepare(checklist);
          await check.mutateAsync({ kind: 'consulting', id, ...request });
        } catch (error) {
          toast.error(
            'Application registered, but documents were not saved. Open Edit to retry. ' +
              errorMessage(error),
          );
          onClose();
          return;
        }
      }
      toast.success('Application registered.');
      onClose();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };
  const linkButton = (
    <button type="button" className={s.button} onClick={() => setPicker('npl')}>
      Link NPL
    </button>
  );
  return (
    <Popup
      open
      width={1200}
      title={title}
      className={s.modal}
      footerAlign="right"
      cancelText="Cancel"
      confirmText="Register"
      onCancel={onClose}
      confirmLoading={pending}
      onConfirm={() => void submit()}
    >
      <div className={s.content}>
        <h2>{title}</h2>
        <div className={s.summary}>
          {[
            ['Application No.', 'Issued on registration'],
            ['Applicant', name],
            ['Consulting Type', consultingTypes[type]],
            ['Application Date', '-'],
            ['Receiver', receiver],
          ].map(([label, value], i) => (
            <div key={label}>
              <span>{label}</span>
              <strong>{value || '-'}</strong>
              {i === 1 && member && (
                <small>{memberTypes[member.mbrTypeCd || ''] || member.mbrTypeNm}</small>
              )}
              {i === 2 && fee && (
                <small>{itemName(items.data?.find((i) => i.feeId === fee)?.name || '')}</small>
              )}
              {i === 0 && <StatusBadge>Offline</StatusBadge>}
            </div>
          ))}
        </div>
        <div className={s.steps}>
          {steps.map(([label, , doc], i) => {
            const step = i + 1;
            const state = stepState(step);
            return (
              <button
                key={label}
                type="button"
                disabled={step > maxStep}
                data-state={state}
                onClick={() => selectStep(step)}
              >
                <strong>
                  <span className={s.number}>{state === 'done' ? '✓' : step}</span>
                  {label}
                </strong>
                <div>
                  {doc}
                  {i === 0 ? (
                    <StatusBadge color="green">Received</StatusBadge>
                  ) : i === 1 ? (
                    documents.request.complete ? (
                      <StatusBadge color="green">Received</StatusBadge>
                    ) : (
                      <StatusBadge color="orange">Not Received ({documents.missing})</StatusBadge>
                    )
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
        <Heading step={1} state={stepState(1)} headingRef={bindHeadingRef(1)} />
        <div
          className={s.grid}
          onMouseDownCapture={() => focusStep(1)}
          onFocusCapture={() => focusStep(1)}
        >
          <Field label="Consulting Type" required>
            <AppSelect
              className={s.type}
              aria-label="Consulting Type"
              value={type}
              options={Object.entries(consultingTypes).map(([value, label]) => ({ value, label }))}
              onChange={(v) => {
                setType(v);
                setTarget(undefined);
              }}
            />
          </Field>
          <Field label="Linked Direct Inquiry">
            <TextInput
              placeholder="Enter inquiry no."
              value={inquiry}
              maxLength={20}
              onChange={(e) => setInquiry(e.target.value)}
            />
          </Field>
        </div>
        <Heading step={2} state={stepState(2)} headingRef={bindHeadingRef(2)} />
        <div onMouseDownCapture={() => focusStep(2)} onFocusCapture={() => focusStep(2)}>
          <ConsultingDocuments state={documents} disabled={pending} />
        </div>
        <Heading step={3} state={stepState(3)} headingRef={bindHeadingRef(3)} />
        <div
          className={s.grid}
          onMouseDownCapture={() => focusStep(3)}
          onFocusCapture={() => focusStep(3)}
        >
          <div className={s.pair}>
            <Field label="Staff in Charge">
              <Lookup
                placeholder="Select staff"
                value={staff?.empNm}
                onOpen={() => setPicker('staff')}
                onClear={() => setStaff(undefined)}
              />
            </Field>
            <Field label="Approver">
              <Lookup
                placeholder="Select approver"
                value={approver?.empNm}
                onOpen={() => setPicker('approver')}
                onClear={() => setApprover(undefined)}
              />
            </Field>
          </div>
        </div>
        <Heading step={4} state={stepState(4)} headingRef={bindHeadingRef(4)} />
        <Heading step={0} />
        <OcrAutoFill
          confirmReplace={false}
          unavailableMessage="OCR is unavailable. Enter the values manually. Files will be uploaded on registration."
          onAttach={(selected) => setFiles((prev) => [...prev, ...selected])}
        />
        {files.length > 0 && (
          <div>
            {files.map((file, i) => (
              <button
                type="button"
                className={s.button}
                key={i}
                onClick={() => setFiles((prev) => prev.filter((_, index) => index !== i))}
              >
                {file.name} <CloseOutlined />
              </button>
            ))}
          </div>
        )}
        <section onMouseDownCapture={() => focusStep(4)} onFocusCapture={() => focusStep(4)}>
          <h3>Applicant Information</h3>
          <div className={s.grid}>
            <div className={s.pair}>
              <Field label="Individual/Organization Name">
                <TextInput disabled value={name || ''} placeholder={auto} />
              </Field>
              <Field label="Member Code" required>
                <Lookup
                  placeholder="Search Member"
                  value={memberNo ?? ''}
                  onClear={() => setMemberNo(null)}
                  onOpen={() => setPicker('member')}
                />
              </Field>
            </div>
            <Field label="Phone Number">
              <div className={s.phone}>
                <AppSelect disabled value={'+' + (member?.phoneCode || '84').replace(/^\+/, '')} />
                <TextInput disabled value={member?.phoneNumber || ''} placeholder={auto} />
              </div>
            </Field>
            <Field label="Address">
              <div className={s.address}>
                <AppSelect
                  disabled
                  value={member?.address?.mctpvNm}
                  placeholder="Automatic on member selection"
                />
                <AppSelect
                  disabled
                  value={member?.address?.distNm}
                  placeholder="Automatic on member selection"
                />
              </div>
              <TextInput disabled value={member?.address?.daddr || ''} placeholder={auto} />
            </Field>
          </div>
        </section>
        <section onMouseDownCapture={() => focusStep(4)} onFocusCapture={() => focusStep(4)}>
          <h3>Other Information</h3>
          <div className={s.grid}>
            <Field label="Currency">
              <AppRadio.Group value={currency} onChange={(e) => setCurrency(e.target.value)}>
                <AppRadio value="VND">VND</AppRadio>
                <AppRadio value="USD">USD</AppRadio>
              </AppRadio.Group>
            </Field>
          </div>
        </section>
        <section onMouseDownCapture={() => focusStep(4)} onFocusCapture={() => focusStep(4)}>
          <h3>Target NPLs/Collateral</h3>
          {target ? (
            <LinkedTarget
              target={target}
              actions={
                <>
                  <button type="button" className={s.button} onClick={() => setTarget(undefined)}>
                    Remove
                  </button>
                  {linkButton}
                </>
              }
            />
          ) : (
            <>
              <div className={s.targets}>
                <strong>Linked NPLs (0 NPLs)</strong>
                {linkButton}
              </div>
              <div className={s.empty}>No linked NPLs.</div>
            </>
          )}
        </section>
        <section onMouseDownCapture={() => focusStep(4)} onFocusCapture={() => focusStep(4)}>
          <h3>Consulting Purpose</h3>
          <div className={s.grid}>
            <Field label="Consulting Item" required>
              <AppSelect
                className={s.item}
                aria-label="Consulting Item"
                placeholder="Select"
                loading={items.isFetching}
                options={items.data?.map((i) => ({ label: itemName(i.name), value: i.feeId }))}
                value={fee || undefined}
                onChange={setFee}
              />
            </Field>
            <Field label="Estimated Fee">{feeText(estimate.data)}</Field>
            <Field label="Consulting Purpose" required>
              <TextArea
                className={s.purpose}
                placeholder="Enter"
                maxLength={3000}
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
              />
              <div className={s.counter}>{purpose.length} / 3,000</div>
            </Field>
          </div>
        </section>
      </div>
      {picker === 'member' && (
        <MemberSearchPopup
          onClose={closePicker}
          onSelect={(m) => {
            setMemberNo(m.mbrNo);
            closePicker();
          }}
        />
      )}
      {picker === 'npl' && (
        <ConsultingTargetSearch
          type={type}
          onClose={closePicker}
          onSelect={(v) => {
            setTarget(v);
            closePicker();
          }}
        />
      )}
      {(picker === 'staff' || picker === 'approver') && (
        <EmployeeSearchPopup
          title={picker === 'staff' ? 'Select staff' : 'Select approver'}
          source={{
            type: 'candidates',
            atrzProcCd: tradeProcessCode('consulting', 'RCPT'),
            stpNo: picker === 'staff' ? RECEIPT_OFFICER_STEP : 3,
          }}
          onClose={closePicker}
          onSelect={(v) => {
            if (picker === 'staff') setStaff(v);
            else setApprover(v);
            closePicker();
          }}
        />
      )}
    </Popup>
  );
}
