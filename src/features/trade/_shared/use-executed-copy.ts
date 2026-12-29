import { useState } from 'react';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import { useNotify } from '@/hooks/use-notify';
import type { BrokerageContract, ContractKind } from '@/api/trade/brokerage-contract-api';
import { errorMessage } from '@/utils/system-utils';
import { text } from './application-display';
import { bc } from './brokerage-contract-display';
import { useUploadExecutedCopy } from './use-brokerage-contracts';

export const COPY_EXTENSIONS = ['pdf', 'jpg', 'jpeg', 'png'];
const MAX_SIZE = 10 * 1024 * 1024;

/** A signed copy or a sale contract: PDF, JPG or PNG up to 10MB. */
export const isAttachable = (file: File) =>
  COPY_EXTENSIONS.includes(file.name.split('.').pop()?.toLowerCase() ?? '') &&
  file.size <= MAX_SIZE;

export type ExecutedCopySource = Pick<
  BrokerageContract,
  'srvcCtrtCd' | 'executedCopy' | 'sgntrEmpNo' | 'sgntrEmpNm' | 'sgnAprvDt'
>;

type Errors = Partial<Record<'file' | 'signatory' | 'date', string>>;

/**
 * The signed copy, who signed it and when: what [Upload Executed Copy] stores on its own, apart from [Save].
 * Brokerage contracts have the messages of their design (sale 5029:180951, purchase 5029:171884); `termination`
 * is the termination confirmation.
 */
export function useExecutedCopy(kind: ContractKind, d: ExecutedCopySource, termination?: boolean) {
  const { toast, dialog } = useNotify();
  const upload = useUploadExecutedCopy();
  const sale = kind === 'sale';
  const brokerage = kind !== 'consulting';
  const stored = d.executedCopy;
  const [file, setFile] = useState<File | null>(null);
  const [signatory, setSignatory] = useState(
    d.sgntrEmpNo ? { empNo: d.sgntrEmpNo, empNm: d.sgntrEmpNm ?? d.sgntrEmpNo } : null,
  );
  const [date, setDate] = useState<Dayjs | null>(d.sgnAprvDt ? dayjs(d.sgnAprvDt) : null);
  const [errors, setErrors] = useState<Errors>({});

  const clearError = (name: keyof Errors) => setErrors((prev) => ({ ...prev, [name]: undefined }));

  const choose = (chosen?: File) => {
    if (!chosen) return;
    if (!isAttachable(chosen)) {
      if (brokerage) dialog.warning({ content: bc('errors.fileTypePopup'), okCancel: false });
      else setErrors((prev) => ({ ...prev, file: bc('errors.fileNotAllowed') }));
      return;
    }
    setFile(chosen);
    clearError('file');
  };

  const missing = (label: string, consultingKey: string) =>
    brokerage ? text('messages.sys.fieldRequired', { label }) : bc(`errors.${consultingKey}`);
  const missingCopy = () =>
    kind === 'purchase'
      ? bc('errors.executedCopyRequired')
      : missing(bc('final.executedCopy'), 'fileRequired');

  /** What the upload changes; replacing a stored purchase copy moves no status. */
  const question = () => {
    if (!brokerage) return 'messages.confirmUpload';
    if (termination) return 'messages.confirmUploadClosed';
    if (sale) return 'messages.confirmUploadCompleted';
    return stored ? 'messages.confirmUpload' : 'messages.confirmUploadProgress';
  };

  const submit = () => {
    const next: Errors = {
      file: file || stored ? undefined : missingCopy(),
      signatory: signatory ? undefined : missing(bc('final.signatory'), 'signatoryRequired'),
      date: date ? undefined : missing(bc('final.approvalDate'), 'approvalDateRequired'),
    };
    setErrors(next);
    if (next.file || next.signatory || next.date) return;
    dialog.confirm({
      content: bc(question()),
      ...(brokerage && { okText: bc('confirm.upload') }),
      onOk: async () => {
        try {
          await upload.mutateAsync({
            kind,
            id: d.srvcCtrtCd,
            file,
            fileUnqId: stored?.fileUnqId,
            termination,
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

  return {
    stored,
    file,
    signatory,
    date,
    errors,
    pending: upload.isPending,
    choose,
    pickSignatory: (employee: { empNo: string; empNm: string }) => {
      setSignatory(employee);
      clearError('signatory');
    },
    pickDate: (value: Dayjs | null) => {
      setDate(value);
      clearError('date');
    },
    submit,
  };
}

export type ExecutedCopyForm = ReturnType<typeof useExecutedCopy>;
