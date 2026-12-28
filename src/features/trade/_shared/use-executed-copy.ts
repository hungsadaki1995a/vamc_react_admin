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
 * A sale contract has its own messages (design 5029:180951); `termination` is its termination confirmation.
 */
export function useExecutedCopy(kind: ContractKind, d: ExecutedCopySource, termination?: boolean) {
  const { toast, dialog } = useNotify();
  const upload = useUploadExecutedCopy();
  const sale = kind === 'sale';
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
      if (sale) dialog.warning({ content: bc('errors.fileTypePopup'), okCancel: false });
      else setErrors((prev) => ({ ...prev, file: bc('errors.fileNotAllowed') }));
      return;
    }
    setFile(chosen);
    clearError('file');
  };

  const missing = (label: string, purchaseKey: string) =>
    sale ? text('messages.sys.fieldRequired', { label }) : bc(`errors.${purchaseKey}`);

  const submit = () => {
    const next: Errors = {
      file: file || stored ? undefined : missing(bc('final.executedCopy'), 'fileRequired'),
      signatory: signatory ? undefined : missing(bc('final.signatory'), 'signatoryRequired'),
      date: date ? undefined : missing(bc('final.approvalDate'), 'approvalDateRequired'),
    };
    setErrors(next);
    if (next.file || next.signatory || next.date) return;
    dialog.confirm({
      content: bc(
        !sale
          ? 'messages.confirmUpload'
          : termination
            ? 'messages.confirmUploadClosed'
            : 'messages.confirmUploadCompleted',
      ),
      ...(sale && { okText: bc('confirm.upload') }),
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
