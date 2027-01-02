import { useState } from 'react';
import type { ConsultingContract } from '@/api/trade/consulting-contract-api';
import { isSameQuery } from '@/utils/query-utils';
import { cc } from './consulting-contract-display';

const REPORT_MAX_SIZE = 10 * 1024 * 1024;

interface ReportValues {
  summary: string;
  approver: { empNo: string; empNm: string } | null;
}

/** Consulting report typed in step 2 of Edit; [Save] of the popup stores it. */
export function useReportForm(d: ConsultingContract) {
  const stored: ReportValues = {
    summary: d.cnsltRptpSmryCn ?? '',
    approver: d.rptpAtrzEmpNo
      ? { empNo: d.rptpAtrzEmpNo, empNm: d.rptpAtrzEmpNm ?? d.rptpAtrzEmpNo }
      : null,
  };
  const [typed, setTyped] = useState<ReportValues | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Partial<Record<'file' | 'summary' | 'approver', string>>>(
    {},
  );
  const values = typed ?? stored;

  return {
    values,
    file,
    errors,
    dirty: !!file || (!!typed && !isSameQuery(typed, stored)),
    change: (patch: Partial<ReportValues>) => {
      setTyped({ ...values, ...patch });
      setErrors((prev) => ({
        ...prev,
        ...('summary' in patch && { summary: undefined }),
        ...('approver' in patch && { approver: undefined }),
      }));
    },
    choose: (chosen?: File) => {
      if (!chosen) return;
      const allowed = chosen.name.toLowerCase().endsWith('.pdf') && chosen.size <= REPORT_MAX_SIZE;
      if (allowed) setFile(chosen);
      setErrors((prev) => ({
        ...prev,
        file: allowed ? undefined : cc('errors.reportFileNotAllowed'),
      }));
    },
    validate: () => {
      const next = {
        file: file || d.cnsltRptpFileUnqId ? undefined : cc('errors.reportFileRequired'),
        summary: values.summary.trim() ? undefined : cc('errors.summaryRequired'),
        approver: values.approver ? undefined : cc('errors.approverRequired'),
      };
      setErrors(next);
      return !next.file && !next.summary && !next.approver;
    },
    input: () => ({
      ctrtCd: d.srvcCtrtCd,
      files: file ? [file] : [],
      fileUnqId: d.cnsltRptpFileUnqId,
      summary: values.summary.trim(),
      atrzEmpNo: values.approver?.empNo,
    }),
  };
}

export type ReportFormState = ReturnType<typeof useReportForm>;
