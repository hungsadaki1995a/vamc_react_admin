import { useRef, useState } from 'react';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import ActionButton from '@/components/common/actions/ActionButton';
import AppDatePicker from '@/components/inputs/AppDatePicker';
import { useNotify } from '@/hooks/use-notify';
import type { BrokerageContract, ContractKind } from '@/api/trade/brokerage-contract-api';
import { tradeProcessCode } from '@/api/trade/trade-api';
import { approverStepOf } from '@/api/common/approval-api';
import EmployeeSearchPopup from '@/features/approval/_shared/EmployeeSearchPopup';
import { errorMessage } from '@/utils/system-utils';
import { Field } from './ApplicationFields';
import { SubTitle } from './BrokerageContractParts';
import { bc } from './brokerage-contract-display';
import { useUploadExecutedCopy } from './use-brokerage-contracts';
import form from './application-form.module.scss';
import styles from './brokerage-contract.module.scss';

const ACCEPT = ['pdf', 'jpg', 'jpeg', 'png'];
const MAX_SIZE = 10 * 1024 * 1024;

type Errors = Partial<Record<'file' | 'signatory' | 'date', string>>;

/**
 * Final Contract (Wet-ink Approval) of Edit: the signed copy, who signed it and when. [Upload Executed Copy] stores
 * it on its own, apart from [Save].
 */
export default function ExecutedCopySection({
  kind,
  detail: d,
  number,
  disabled,
  note,
  filePlaceholder,
  signatoryPlaceholder,
  onPreview,
}: {
  kind: ContractKind;
  detail: Pick<
    BrokerageContract,
    'srvcCtrtCd' | 'executedCopy' | 'sgntrEmpNo' | 'sgntrEmpNm' | 'sgnAprvDt'
  >;
  number: number;
  /** Shown but not usable yet (before the draft is approved), with `note` saying why. */
  disabled?: boolean;
  note?: string;
  filePlaceholder?: string;
  signatoryPlaceholder?: string;
  onPreview: (url: string) => void;
}) {
  const { toast, dialog } = useNotify();
  const upload = useUploadExecutedCopy();
  const input = useRef<HTMLInputElement>(null);
  const stored = d.executedCopy;
  const [file, setFile] = useState<File | null>(null);
  const [signatory, setSignatory] = useState(
    d.sgntrEmpNo ? { empNo: d.sgntrEmpNo, empNm: d.sgntrEmpNm ?? d.sgntrEmpNo } : null,
  );
  const [date, setDate] = useState<Dayjs | null>(d.sgnAprvDt ? dayjs(d.sgnAprvDt) : null);
  const [errors, setErrors] = useState<Errors>({});
  const [searching, setSearching] = useState(false);

  const fileName = file?.name ?? stored?.fileNm ?? '';

  const choose = (chosen?: File) => {
    if (!chosen) return;
    const extension = chosen.name.split('.').pop()?.toLowerCase() ?? '';
    if (!ACCEPT.includes(extension) || chosen.size > MAX_SIZE) {
      setErrors((prev) => ({ ...prev, file: bc('errors.fileNotAllowed') }));
      return;
    }
    setFile(chosen);
    setErrors((prev) => ({ ...prev, file: undefined }));
  };

  const submit = () => {
    const next: Errors = {
      file: file || stored ? undefined : bc('errors.fileRequired'),
      signatory: signatory ? undefined : bc('errors.signatoryRequired'),
      date: date ? undefined : bc('errors.approvalDateRequired'),
    };
    setErrors(next);
    if (next.file || next.signatory || next.date) return;
    dialog.confirm({
      content: bc('messages.confirmUpload'),
      onOk: async () => {
        try {
          await upload.mutateAsync({
            kind,
            id: d.srvcCtrtCd,
            file,
            fileUnqId: stored?.fileUnqId,
            sgntrEmpNo: signatory!.empNo,
            sgnAprvDt: date!.format('YYYY-MM-DD'),
          });
          setFile(null);
          toast.success(bc('messages.uploaded'));
        } catch (error) {
          toast.error(errorMessage(error));
        }
      },
    });
  };

  return (
    <section>
      <SubTitle number={number} title={bc('final.title')}>
        <ActionButton
          intent="quaternary"
          appearance="outlined"
          loading={upload.isPending}
          disabled={disabled}
          onClick={submit}
        >
          {bc('actions.UPLOAD_EXECUTED_COPY')}
        </ActionButton>
      </SubTitle>
      {note && <div className={styles.lockNote}>{note}</div>}
      <div className={form.table}>
        <div className={form.row}>
          <Field label={bc('final.executedCopy')} required error={errors.file}>
            <div className={styles.pickRow}>
              <div className={styles.readonlyBox}>
                {!file && stored?.previewUrl ? (
                  <button
                    type="button"
                    className={styles.link}
                    onClick={() => onPreview(stored.previewUrl!)}
                  >
                    {fileName}
                  </button>
                ) : (
                  fileName || <span className={styles.faint}>{filePlaceholder}</span>
                )}
              </div>
              <ActionButton
                intent="quaternary"
                appearance="outlined"
                disabled={disabled}
                onClick={() => input.current?.click()}
              >
                {bc('chooseFile')}
              </ActionButton>
              <input
                ref={input}
                type="file"
                hidden
                accept={ACCEPT.map((extension) => `.${extension}`).join(',')}
                aria-label={bc('final.executedCopy')}
                onChange={(e) => {
                  choose(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>
            <span className={form.hint}>{bc('final.fileHint')}</span>
          </Field>
        </div>
        <div className={form.row}>
          <Field label={bc('final.signatory')} required error={errors.signatory}>
            <div className={styles.pickRow}>
              <div className={styles.readonlyBox}>
                {signatory?.empNm ?? <span className={styles.faint}>{signatoryPlaceholder}</span>}
              </div>
              <ActionButton
                intent="secondary"
                appearance="filled"
                disabled={disabled}
                onClick={() => setSearching(true)}
              >
                {bc('final.staffSearch')}
              </ActionButton>
            </div>
          </Field>
        </div>
        <div className={form.row}>
          <Field label={bc('final.approvalDate')} required error={errors.date}>
            <AppDatePicker
              className={styles.date}
              aria-label={bc('final.approvalDate')}
              format="DD-MM-YYYY"
              placeholder="DD-MM-YYYY"
              status={errors.date ? 'error' : undefined}
              disabled={disabled}
              value={date}
              disabledDate={(value) => value.isAfter(dayjs(), 'day')}
              onChange={(value) => {
                setDate(value);
                setErrors((prev) => ({ ...prev, date: undefined }));
              }}
            />
          </Field>
        </div>
      </div>

      {searching && (
        <EmployeeSearchPopup
          source={{
            type: 'candidates',
            atrzProcCd: tradeProcessCode(kind, 'CTRT'),
            stpNo: approverStepOf(tradeProcessCode(kind, 'CTRT')),
          }}
          title={bc('final.staffSearch')}
          onSelect={(employee) => {
            setSignatory(employee);
            setErrors((prev) => ({ ...prev, signatory: undefined }));
            setSearching(false);
          }}
          onClose={() => setSearching(false)}
        />
      )}
    </section>
  );
}
