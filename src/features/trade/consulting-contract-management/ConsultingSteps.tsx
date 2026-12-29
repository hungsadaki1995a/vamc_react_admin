import { useRef, useState } from 'react';
import type { TableColumnsType } from 'antd';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import { useTranslation } from 'react-i18next';
import ActionButton from '@/components/common/actions/ActionButton';
import StatusBadge from '@/components/common/badge/StatusBadge';
import Popup from '@/components/common/popup/Popup';
import DataTable from '@/components/common/table/DataTable';
import AppDatePicker from '@/components/inputs/AppDatePicker';
import AppRadio from '@/components/inputs/AppRadio';
import { useNotify } from '@/hooks/use-notify';
import { approverStepOf } from '@/api/common/approval-api';
import type { ConsultingContract } from '@/api/trade/consulting-contract-api';
import type {
  ConsultationMethod,
  TradeAdditionalConsultation,
  TradeFile,
} from '@/api/trade/trade-api';
import { CONSULTING_REPORT_PROCESS } from '@/api/trade/trade-contract-api';
import EmployeeSearchPopup from '@/features/approval/_shared/EmployeeSearchPopup';
import { codeLabel } from '@/lib/i18n/code-label';
import { dmyToDayjs, formatDateTime } from '@/utils/date-format';
import { errorMessage } from '@/utils/system-utils';
import { Field, LimitedTextArea, PickInput } from '../_shared/ApplicationFields';
import { dateText, dmyText } from '../_shared/application-display';
import { ContractFile, SubTitle } from '../_shared/BrokerageContractParts';
import { bc, documentState } from '../_shared/brokerage-contract-display';
import {
  useAdditionalConsultationAction,
  useSaveConsultingReport,
  useScheduleAdditionalConsultation,
} from '../_shared/use-trade-contract-actions';
import { cc, followUpState, payments, reportState } from './consulting-contract-display';
import { PaymentTable } from './ConsultingContractParts';
import form from '../_shared/application-form.module.scss';
import parts from '../_shared/application-parts.module.scss';
import styles from '../_shared/brokerage-contract.module.scss';

// Steps 2 and 3 of a consulting contract: the consulting report with the fee that follows it, and the follow-up
// consultations the member asks for. Their frames are not part of the design set; the layout follows Step 1.

const SUMMARY_MAX = 2000;
const ANSWER_MAX = 4000;
const REPORT_MAX_SIZE = 10 * 1024 * 1024;

interface Files {
  onPreview: (url: string) => void;
  onDownload: (url: string, name: string) => void;
}

function ReportFiles({ files, ...actions }: { files?: TradeFile[] } & Files) {
  if (!files?.length) return <>-</>;
  return (
    <div>
      {files.map((file) => (
        <ContractFile key={`${file.fileUnqId}-${file.fileSeq}`} file={file} {...actions} />
      ))}
    </div>
  );
}

function ReportStatus({ detail: d }: { detail: ConsultingContract }) {
  const state = documentState(reportState(d))!;
  return (
    <div className={form.row}>
      <Field label={bc('status')}>
        <span className={styles.inline}>
          <StatusBadge color={state.color}>{state.text}</StatusBadge>
          {d.cnsltRptpOpenDt && (
            <span className={styles.faint}>
              {cc('issued', { date: dateText(d.cnsltRptpOpenDt) })}
            </span>
          )}
        </span>
      </Field>
    </div>
  );
}

/** "Fee Payment Confirmation" of the installments that follow the report. */
export function ReportFee({
  detail: d,
  onPaid,
}: {
  detail: ConsultingContract;
  onPaid?: (feeId: string, paidDt?: string) => void;
}) {
  const rows = payments(d).afterReport;
  if (rows.length === 0) return null;
  return (
    <section>
      <SubTitle number={2} title={cc('feeConfirmation')} />
      <div className={form.table}>
        <div className={form.row}>
          <Field label={cc('paymentConfirmation')}>
            <PaymentTable rows={rows} paidLabel={bc('actions.PAID')} onPaid={onPaid} />
          </Field>
        </div>
      </div>
    </section>
  );
}

/** "Consulting Report" as stored; [Request Approval] sends it to its stored approver. */
export function ReportView({
  detail: d,
  onRequest,
  ...files
}: { detail: ConsultingContract; onRequest?: () => void } & Files) {
  const { t } = useTranslation();
  return (
    <section>
      <SubTitle number={1} title={cc('documents.CONSULTING_REPORT')}>
        {onRequest && (
          <ActionButton intent="secondary" appearance="outlined" onClick={onRequest}>
            {t('trade.common.requestApproval')}
          </ActionButton>
        )}
      </SubTitle>
      <div className={form.table}>
        <ReportStatus detail={d} />
        <div className={form.row}>
          <Field label={cc('reportFile')}>
            <ReportFiles files={d.reportFiles} {...files} />
          </Field>
        </div>
        <div className={form.row}>
          <Field label={cc('reportSummary')}>
            <div className={parts.pre}>{d.cnsltRptpSmryCn || '-'}</div>
          </Field>
        </div>
        <div className={form.row}>
          <Field label={bc('approver')}>{d.rptpAtrzEmpNm || '-'}</Field>
        </div>
      </div>
    </section>
  );
}

/** Writing the report: the PDF, the summary the member reads and who approves it. */
export function ReportForm({ detail: d, ...files }: { detail: ConsultingContract } & Files) {
  const { t } = useTranslation();
  const { toast } = useNotify();
  const save = useSaveConsultingReport();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [summary, setSummary] = useState(d.cnsltRptpSmryCn ?? '');
  const [approver, setApprover] = useState(
    d.rptpAtrzEmpNo ? { empNo: d.rptpAtrzEmpNo, empNm: d.rptpAtrzEmpNm ?? d.rptpAtrzEmpNo } : null,
  );
  const [errors, setErrors] = useState<Partial<Record<'file' | 'summary' | 'approver', string>>>(
    {},
  );
  const [searching, setSearching] = useState(false);

  const choose = (chosen?: File) => {
    if (!chosen) return;
    if (!chosen.name.toLowerCase().endsWith('.pdf') || chosen.size > REPORT_MAX_SIZE) {
      setErrors((prev) => ({ ...prev, file: cc('errors.reportFileNotAllowed') }));
      return;
    }
    setFile(chosen);
    setErrors((prev) => ({ ...prev, file: undefined }));
  };

  const submit = async () => {
    const next = {
      file: file || d.cnsltRptpFileUnqId ? undefined : cc('errors.reportFileRequired'),
      summary: summary.trim() ? undefined : cc('errors.summaryRequired'),
      approver: approver ? undefined : cc('errors.approverRequired'),
    };
    setErrors(next);
    if (next.file || next.summary || next.approver) return;
    try {
      await save.mutateAsync({
        ctrtCd: d.srvcCtrtCd,
        files: file ? [file] : [],
        fileUnqId: d.cnsltRptpFileUnqId,
        summary: summary.trim(),
        atrzEmpNo: approver!.empNo,
      });
      setFile(null);
      toast.success(t('messages.trade.reportSaved'));
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <section>
      <SubTitle number={1} title={cc('documents.CONSULTING_REPORT')}>
        <ActionButton
          intent="quaternary"
          appearance="outlined"
          loading={save.isPending}
          onClick={() => void submit()}
        >
          {t('trade.report.saveReport')}
        </ActionButton>
      </SubTitle>
      <div className={form.table}>
        <ReportStatus detail={d} />
        <div className={form.row}>
          <Field label={cc('reportFile')} required error={errors.file}>
            <div className={styles.pickRow}>
              <div className={styles.readonlyBox}>
                {file ? (
                  file.name
                ) : d.reportFiles?.length ? (
                  <ReportFiles files={d.reportFiles} {...files} />
                ) : (
                  <span className={styles.faint}>{t('trade.report.selectTitle')}</span>
                )}
              </div>
              <ActionButton
                intent="quaternary"
                appearance="outlined"
                onClick={() => input.current?.click()}
              >
                {bc('chooseFile')}
              </ActionButton>
              <input
                ref={input}
                type="file"
                hidden
                accept=".pdf"
                aria-label={cc('reportFile')}
                onChange={(e) => {
                  choose(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>
          </Field>
        </div>
        <div className={form.row}>
          <Field label={cc('reportSummary')} required error={errors.summary}>
            <LimitedTextArea
              label={cc('reportSummary')}
              value={summary}
              max={SUMMARY_MAX}
              rows={4}
              placeholder={t('trade.report.summaryPlaceholder')}
              invalid={!!errors.summary}
              onChange={(value) => {
                setSummary(value);
                setErrors((prev) => ({ ...prev, summary: undefined }));
              }}
            />
          </Field>
        </div>
        <div className={form.row}>
          <Field label={bc('approver')} required error={errors.approver}>
            <PickInput
              label={bc('approver')}
              value={approver?.empNm}
              placeholder={bc('approval.selectApprover')}
              invalid={!!errors.approver}
              clearLabel={t('trade.common.clear')}
              onOpen={() => setSearching(true)}
              onClear={() => setApprover(null)}
            />
          </Field>
        </div>
      </div>

      {searching && (
        <EmployeeSearchPopup
          source={{
            type: 'candidates',
            atrzProcCd: CONSULTING_REPORT_PROCESS,
            stpNo: approverStepOf(CONSULTING_REPORT_PROCESS),
          }}
          title={t('approval.request.approverSearch')}
          onSelect={(employee) => {
            setApprover(employee);
            setErrors((prev) => ({ ...prev, approver: undefined }));
            setSearching(false);
          }}
          onClose={() => setSearching(false)}
        />
      )}
    </section>
  );
}

type ScheduleState = {
  row: TradeAdditionalConsultation;
  mode: 'receive' | 'schedule';
};

function scheduleSummary(row: TradeAdditionalConsultation): string {
  const method = row.cnsMthCd
    ? codeLabel('trade.report.consultationMethods', row.cnsMthCd, '')
    : '';
  const date = row.cnsDmy ? dmyText(row.cnsDmy) : '';
  return [method, date !== '-' ? date : ''].filter(Boolean).join(' · ') || '-';
}

/** Follow-up requests of the member; with `actions` they can be accepted, scheduled and answered. */
export function FollowUps({
  detail: d,
  actions = [],
  onPreview,
}: {
  detail: ConsultingContract;
  /** Available actions, given in Edit. */
  actions?: string[];
  onPreview: (url: string) => void;
}) {
  const { t } = useTranslation();
  const { toast } = useNotify();
  const consultation = useAdditionalConsultationAction();
  const updateSchedule = useScheduleAdditionalConsultation();
  const input = useRef<HTMLInputElement>(null);
  const [scheduling, setScheduling] = useState<ScheduleState | null>(null);
  const [method, setMethod] = useState<ConsultationMethod>('FACE');
  const [scheduleDate, setScheduleDate] = useState<Dayjs | null>(null);
  const [answering, setAnswering] = useState<TradeAdditionalConsultation | null>(null);
  const [answer, setAnswer] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const rows = d.additionalConsultations ?? [];

  const openSchedule = (next: ScheduleState | null) => {
    setScheduling(next);
    setMethod(next?.row.cnsMthCd ?? 'FACE');
    setScheduleDate(next ? dmyToDayjs(next.row.cnsDmy) : null);
  };

  const openAnswer = (row: TradeAdditionalConsultation | null) => {
    setAnswering(row);
    setAnswer('');
    setFile(null);
  };

  const submitSchedule = async () => {
    if (!scheduling || !scheduleDate) return;
    const body = {
      cnsMthCd: method,
      cnsDt: scheduleDate.format('YYYY-MM-DD'),
    };
    try {
      if (scheduling.mode === 'receive') {
        await consultation.mutateAsync({
          ctrtCd: d.srvcCtrtCd,
          adtnId: scheduling.row.adtnId,
          complete: false,
          schedule: body,
        });
        toast.success(t('messages.trade.additionalReceived'));
      } else {
        await updateSchedule.mutateAsync({
          ctrtCd: d.srvcCtrtCd,
          adtnId: scheduling.row.adtnId,
          body,
        });
        toast.success(t('messages.trade.additionalScheduled'));
      }
      openSchedule(null);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const send = async () => {
    try {
      await consultation.mutateAsync({
        ctrtCd: d.srvcCtrtCd,
        adtnId: answering!.adtnId,
        complete: true,
        resultCn: answer.trim(),
        files: file ? [file] : [],
      });
      toast.success(t('messages.trade.additionalAnswered'));
      openAnswer(null);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const columns: TableColumnsType<TradeAdditionalConsultation> = [
    {
      title: t('trade.common.requested'),
      dataIndex: 'crtDt',
      width: 140,
      align: 'center',
      render: (value?: string) => formatDateTime(value),
    },
    {
      title: t('trade.report.request'),
      dataIndex: 'rqstCn',
      render: (value?: string) => <div className={parts.pre}>{value || '-'}</div>,
    },
    {
      title: t('trade.report.schedule'),
      key: 'schedule',
      width: 180,
      align: 'center',
      render: (_, row) => scheduleSummary(row),
    },
    {
      title: t('trade.common.status'),
      dataIndex: 'adtnSttsCd',
      width: 110,
      align: 'center',
      render: (value?: string) => {
        const state = documentState(followUpState(value))!;
        return (
          <StatusBadge color={state.color}>
            {codeLabel('trade.report.additionalStatuses', value)}
          </StatusBadge>
        );
      },
    },
    {
      title: t('trade.report.answer'),
      dataIndex: 'rsltCn',
      render: (value: string | undefined, row) => (
        <>
          <div className={parts.pre}>{value || '-'}</div>
          {row.rsltFile && (
            <button type="button" className={styles.link} onClick={() => onPreview(row.rsltFile!)}>
              {cc('attachment')}
            </button>
          )}
        </>
      ),
    },
  ];
  const receivable = actions.includes('RECEIVE_ADDITIONAL_CONSULTATION');
  const answerable = actions.includes('COMPLETE_ADDITIONAL_CONSULTATION');
  if (receivable || answerable) {
    columns.push({
      title: t('trade.common.action'),
      key: 'action',
      width: 220,
      align: 'center',
      render: (_, row) => {
        if (receivable && row.adtnSttsCd === 'RQST') {
          return (
            <ActionButton
              size="small"
              intent="quaternary"
              appearance="outlined"
              onClick={() => openSchedule({ row, mode: 'receive' })}
            >
              {cc('actions.ACCEPT_CONSULTATION')}
            </ActionButton>
          );
        }
        if (row.adtnSttsCd === 'RCPT') {
          return (
            <span className={styles.inline}>
              <ActionButton
                size="small"
                intent="quaternary"
                appearance="outlined"
                onClick={() => openSchedule({ row, mode: 'schedule' })}
              >
                {t('trade.report.scheduleAction')}
              </ActionButton>
              {answerable && (
                <ActionButton
                  size="small"
                  intent="secondary"
                  appearance="outlined"
                  onClick={() => openAnswer(row)}
                >
                  {t('trade.report.answer')}
                </ActionButton>
              )}
            </span>
          );
        }
        return '-';
      },
    });
  }

  const schedulePending = consultation.isPending || updateSchedule.isPending;

  return (
    <section>
      <h4>{t('trade.report.followUps')}</h4>
      <DataTable<TradeAdditionalConsultation>
        rowKey="adtnId"
        columns={columns}
        dataSource={rows}
        pagination={false}
      />

      {scheduling && (
        <Popup
          open
          width={600}
          title={t('trade.report.scheduleTitle')}
          footerAlign="right"
          onCancel={() => openSchedule(null)}
          cancelText={t('messages.dialog.cancel')}
          confirmText={
            scheduling.mode === 'receive'
              ? cc('actions.ACCEPT_CONSULTATION')
              : t('trade.report.saveSchedule')
          }
          confirmLoading={schedulePending}
          confirmDisabled={!scheduleDate}
          onConfirm={() => void submitSchedule()}
        >
          <div className={form.content}>
            <div className={styles.readonlyBox}>{scheduling.row.rqstCn}</div>
            <div className={form.table}>
              <div className={form.row}>
                <Field label={t('trade.report.consultationMethod')} required>
                  <AppRadio.Group
                    value={method}
                    onChange={(e) => setMethod(e.target.value as ConsultationMethod)}
                  >
                    <AppRadio value="FACE">{t('trade.report.consultationMethods.FACE')}</AppRadio>
                    <AppRadio value="ONLN">{t('trade.report.consultationMethods.ONLN')}</AppRadio>
                  </AppRadio.Group>
                </Field>
              </div>
              <div className={form.row}>
                <Field label={t('trade.report.consultationDate')} required>
                  <AppDatePicker
                    format="DD-MM-YYYY"
                    placeholder="DD-MM-YYYY"
                    value={scheduleDate}
                    disabledDate={(current) => current.isBefore(dayjs().startOf('day'), 'day')}
                    onChange={(next) => setScheduleDate(next)}
                  />
                </Field>
              </div>
            </div>
          </div>
        </Popup>
      )}

      {answering && (
        <Popup
          open
          width={600}
          title={t('trade.report.answerTitle')}
          footerAlign="right"
          onCancel={() => openAnswer(null)}
          cancelText={t('messages.dialog.cancel')}
          confirmText={t('trade.report.sendAnswer')}
          confirmLoading={consultation.isPending}
          confirmDisabled={!answer.trim()}
          onConfirm={() => void send()}
        >
          <div className={form.content}>
            <div className={styles.readonlyBox}>{answering.rqstCn}</div>
            <LimitedTextArea
              label={t('trade.report.answer')}
              value={answer}
              max={ANSWER_MAX}
              rows={5}
              placeholder={t('trade.report.answerPlaceholder')}
              onChange={setAnswer}
            />
            <div className={styles.pickRow}>
              <div className={styles.readonlyBox}>
                {file?.name ?? <span className={styles.faint}>{t('trade.report.attachment')}</span>}
              </div>
              <ActionButton
                intent="quaternary"
                appearance="outlined"
                onClick={() => input.current?.click()}
              >
                {bc('chooseFile')}
              </ActionButton>
              <input
                ref={input}
                type="file"
                hidden
                accept=".pdf,.jpg,.jpeg,.png"
                aria-label={t('trade.report.attachment')}
                onChange={(e) => {
                  setFile(e.target.files?.[0] ?? null);
                  e.target.value = '';
                }}
              />
            </div>
          </div>
        </Popup>
      )}
    </section>
  );
}
