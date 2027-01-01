import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import AppRadio from '@/components/inputs/AppRadio';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import { useNotify } from '@/hooks/use-notify';
import { APPROVAL_PROCESS_ERRORS } from '@/api/system/approval-process-api';
import type {
  ApprovalProcessDetail,
  ApprovalProcessStepRequest,
  YesNo,
} from '@/api/system/approval-process-api';
import {
  SysField,
  SysFieldGrid,
  SysFormModal,
  SysFormSection,
} from '@/components/common/sys-ui/SysFormUi';
import { SysButton } from '@/components/common/sys-ui/SysListUi';
import { getUseYnRadioOptions } from '@/config/sys-constants';
import { SYS_DIALOG_LABELS, SYS_MESSAGES } from '@/config/sys-messages';
import { useFieldErrors } from '@/hooks/use-field-errors';
import { useSysDialogs } from '@/hooks/use-sys-dialogs';
import { apiErrorCode, errorMessage, roleName } from '@/utils/system-utils';
import {
  MAX_STEPS,
  PROCESS_CODE_MAX,
  PROCESS_CODE_PATTERN,
  PROCESS_NAME_MAX,
  STEP_NAME_MAX,
} from './approval-process-constants';
import {
  useActiveRoleGroups,
  useActiveRoles,
  useApprovalProcess,
  useCreateApprovalProcess,
  useDeleteApprovalProcess,
  useUpdateApprovalProcess,
} from './use-approval-processes';
import styles from './approval-process-management.module.scss';

// Approval process register / edit popup: process fields and the ordered steps (step N is row N).

type Field = 'atrzProcCd' | 'atrzProcNm' | 'useYn' | 'steps';

/** One editable step; `key` keeps React rows stable while steps move. */
interface StepRow {
  key: string;
  stpNm: string;
  roleGroupId: string;
  roleId: string;
  /** Step number to return to on rejection, null = none. */
  rjctStpNo: number | null;
}

let rowSeq = 0;
const newRow = (row: Partial<StepRow> = {}): StepRow => ({
  key: `step-${(rowSeq += 1)}`,
  stpNm: '',
  roleGroupId: '',
  roleId: '',
  rjctStpNo: null,
  ...row,
});

/** Keeps every rejection target valid after a move / removal: it must point to an earlier step. */
function normalizeRejects(rows: StepRow[]): StepRow[] {
  return rows.map((row, index) =>
    row.rjctStpNo !== null && row.rjctStpNo > index ? { ...row, rjctStpNo: null } : row,
  );
}

function toRequestSteps(rows: StepRow[]): ApprovalProcessStepRequest[] {
  return rows.map((row, index) => ({
    stpNo: index + 1,
    stpNm: row.stpNm.trim(),
    roleGroupId: row.roleGroupId,
    roleId: row.roleId,
    rjctStpNo: row.rjctStpNo ?? undefined,
  }));
}

/** Role picker of one step: the roles of the step's group, active only. */
function StepRoleSelect({
  row,
  disabled,
  onChange,
}: {
  row: StepRow;
  disabled: boolean;
  onChange: (roleId: string) => void;
}) {
  const { t } = useTranslation();
  const { data: roles = [], isFetching } = useActiveRoles(row.roleGroupId || null);
  const options = roles.map((role) => ({
    value: role.roleId,
    label: `${roleName(role.roleNm)} (${role.roleId})`,
  }));
  // A stored role that is no longer active still shows its code instead of a blank select
  if (row.roleId && !isFetching && !options.some((o) => o.value === row.roleId)) {
    options.push({ value: row.roleId, label: t('system.inactiveOption', { name: row.roleId }) });
  }
  return (
    <AppSelect<string>
      className={styles.fullWidth}
      placeholder={row.roleGroupId ? t('system.selectRole') : t('system.selectAGroupFirst')}
      options={options}
      value={row.roleId || undefined}
      loading={isFetching}
      disabled={disabled || !row.roleGroupId}
      onChange={onChange}
    />
  );
}

interface FormModalProps {
  /** null = register. */
  detail: ApprovalProcessDetail | null;
  canWrite: boolean;
  onClose: () => void;
}

function ApprovalProcessFormModal({ detail, canWrite, onClose }: FormModalProps) {
  const { t } = useTranslation();
  const isCreate = detail === null;
  const editable = canWrite;
  const { toast } = useNotify();
  const { confirm } = useSysDialogs();
  const { errors, setError, clearError, checkRequired, applyApiError } = useFieldErrors<Field>();
  const [values, setValues] = useState({
    atrzProcCd: detail?.atrzProcCd ?? '',
    atrzProcNm: detail?.atrzProcNm ?? '',
    useYn: (detail?.useYn ?? 'Y') as YesNo,
  });
  const [rows, setRows] = useState<StepRow[]>(() =>
    detail?.steps?.length
      ? [...detail.steps]
          .sort((a, b) => a.stpNo - b.stpNo)
          .map((step) =>
            newRow({
              stpNm: step.stpNm,
              roleGroupId: step.roleGroupId,
              roleId: step.roleId,
              rjctStpNo: step.rjctStpNo ?? null,
            }),
          )
      : [newRow()],
  );
  const { data: roleGroups = [] } = useActiveRoleGroups();
  const createProcess = useCreateApprovalProcess();
  const updateProcess = useUpdateApprovalProcess();
  const deleteProcess = useDeleteApprovalProcess();

  const groupOptions = roleGroups.map((group) => ({
    value: group.roleGroupId,
    label: `${roleName(group.roleGroupNm)} (${group.roleGroupId})`,
  }));

  const change = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    clearError(key);
  };

  const updateRows = (next: StepRow[]) => {
    setRows(normalizeRejects(next));
    clearError('steps');
  };
  const changeRow = (index: number, patch: Partial<StepRow>) =>
    updateRows(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  const moveRow = (index: number, delta: -1 | 1) => {
    const next = [...rows];
    const [moved] = next.splice(index, 1);
    next.splice(index + delta, 0, moved);
    updateRows(next);
  };

  const validate = (): boolean => {
    if (
      !checkRequired(
        values,
        isCreate ? ['atrzProcCd', 'atrzProcNm', 'useYn'] : ['atrzProcNm', 'useYn'],
      )
    )
      return false;
    if (isCreate && !PROCESS_CODE_PATTERN.test(values.atrzProcCd.trim())) {
      setError('atrzProcCd', t('messages.system.approvalProcess.codeFormat'));
      return false;
    }
    if (rows.length === 0) {
      setError('steps', t('messages.system.approvalProcess.stepsRequired'));
      return false;
    }
    if (rows.some((row) => !row.stpNm.trim() || !row.roleGroupId || !row.roleId)) {
      setError('steps', t('messages.system.approvalProcess.stepIncomplete'));
      return false;
    }
    return true;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    const steps = toRequestSteps(rows);
    try {
      if (isCreate) {
        await createProcess.mutateAsync({
          atrzProcCd: values.atrzProcCd.trim(),
          atrzProcNm: values.atrzProcNm.trim(),
          useYn: values.useYn,
          steps,
        });
        toast.success(SYS_MESSAGES.registered);
      } else {
        await updateProcess.mutateAsync({
          atrzProcId: detail.atrzProcId,
          request: { atrzProcNm: values.atrzProcNm.trim(), useYn: values.useYn, steps },
        });
        toast.success(SYS_MESSAGES.updated);
      }
      onClose();
    } catch (e) {
      const handled = applyApiError(e, {
        [APPROVAL_PROCESS_ERRORS.duplicateCode]: [
          'atrzProcCd',
          t('messages.system.approvalProcess.duplicateCode'),
        ],
        [APPROVAL_PROCESS_ERRORS.invalidStepOrder]: [
          'steps',
          t('messages.system.approvalProcess.invalidStepOrder'),
        ],
        [APPROVAL_PROCESS_ERRORS.invalidRejectStep]: [
          'steps',
          t('messages.system.approvalProcess.invalidRejectStep'),
        ],
        [APPROVAL_PROCESS_ERRORS.invalidRole]: [
          'steps',
          t('messages.system.approvalProcess.invalidRole'),
        ],
      });
      if (!handled) toast.error(errorMessage(e));
    }
  };

  const handleDelete = () => {
    if (!detail) return;
    confirm({
      content: t('messages.system.approvalProcess.confirmDelete'),
      okText: SYS_DIALOG_LABELS.delete,
      danger: true,
      onOk: async () => {
        try {
          await deleteProcess.mutateAsync(detail.atrzProcId);
          toast.success(SYS_MESSAGES.deleted);
          onClose();
        } catch (e) {
          toast.error(
            apiErrorCode(e) === APPROVAL_PROCESS_ERRORS.inUse
              ? t('messages.system.approvalProcess.inUse')
              : errorMessage(e),
          );
        }
      },
    });
  };

  const title = isCreate
    ? t('system.registerApprovalProcess')
    : editable
      ? t('system.editApprovalProcess')
      : t('system.approvalProcessDetail');

  return (
    <SysFormModal
      open
      width={1200}
      title={title}
      submitText={isCreate ? t('common.register') : t('common.edit')}
      onSubmit={editable ? () => void handleSubmit() : undefined}
      submitting={createProcess.isPending || updateProcess.isPending}
      onCancel={onClose}
      notice={
        !isCreate && (
          <p className={styles.notice}>{t('messages.system.approvalProcess.sessionsKeepSteps')}</p>
        )
      }
      leftActions={
        !isCreate &&
        editable && (
          <SysButton look="danger" loading={deleteProcess.isPending} onClick={handleDelete}>
            {t('common.delete')}
          </SysButton>
        )
      }
    >
      <SysFormSection title={t('system.process')}>
        <SysFieldGrid columns={3}>
          <SysField
            label={t('system.processCode')}
            required
            error={errors.atrzProcCd}
            hint={isCreate ? t('messages.system.approvalProcess.codeHint') : undefined}
          >
            <TextInput
              value={values.atrzProcCd}
              maxLength={PROCESS_CODE_MAX}
              placeholder={t('common.exampleValue', { value: 'PROC_MBR_JOIN' })}
              disabled={!isCreate}
              onChange={(e) => change('atrzProcCd', e.target.value.toUpperCase())}
            />
          </SysField>
          <SysField label={t('system.processName')} required error={errors.atrzProcNm}>
            <TextInput
              value={values.atrzProcNm}
              maxLength={PROCESS_NAME_MAX}
              readOnly={!editable}
              onChange={(e) => change('atrzProcNm', e.target.value)}
            />
          </SysField>
          <SysField label={t('system.use')} required error={errors.useYn}>
            <AppRadio.Group
              options={getUseYnRadioOptions()}
              value={values.useYn}
              disabled={!editable}
              onChange={(e) => change('useYn', e.target.value as YesNo)}
            />
          </SysField>
        </SysFieldGrid>
      </SysFormSection>

      <SysFormSection
        title={t('system.steps')}
        actions={
          editable && (
            <SysButton
              look="navy"
              disabled={rows.length >= MAX_STEPS}
              onClick={() => updateRows([...rows, newRow()])}
            >
              {t('system.addStep')}
            </SysButton>
          )
        }
      >
        <div className={styles.stepsWrap}>
          <table className={styles.stepsTable}>
            <thead>
              <tr>
                <th className={styles.stepNo}>{t('system.step')}</th>
                <th>{t('system.stepName')}</th>
                <th>{t('system.roleGroup')}</th>
                <th>{t('system.role')}</th>
                <th>{t('system.returnOnRejection')}</th>
                {editable && <th className={styles.stepActions}>{t('common.order')}</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={row.key}>
                  <td className={styles.stepNo}>{index + 1}</td>
                  <td className={styles.stepName}>
                    <TextInput
                      value={row.stpNm}
                      maxLength={STEP_NAME_MAX}
                      placeholder={t('common.exampleValue', { value: 'RCPT, PRCS' })}
                      readOnly={!editable}
                      onChange={(e) => changeRow(index, { stpNm: e.target.value })}
                    />
                  </td>
                  <td className={styles.stepRole}>
                    <AppSelect<string>
                      className={styles.fullWidth}
                      placeholder={t('common.selectGroup')}
                      options={groupOptions}
                      value={row.roleGroupId || undefined}
                      disabled={!editable}
                      onChange={(roleGroupId) => changeRow(index, { roleGroupId, roleId: '' })}
                    />
                  </td>
                  <td className={styles.stepRole}>
                    <StepRoleSelect
                      row={row}
                      disabled={!editable}
                      onChange={(roleId) => changeRow(index, { roleId })}
                    />
                  </td>
                  <td className={styles.stepReject}>
                    <AppSelect<number>
                      className={styles.fullWidth}
                      options={[
                        { value: 0, label: t('system.none') },
                        ...rows.slice(0, index).map((_, i) => ({
                          value: i + 1,
                          label: t('system.stepNo', { no: i + 1 }),
                        })),
                      ]}
                      value={row.rjctStpNo ?? 0}
                      disabled={!editable || index === 0}
                      onChange={(v) => changeRow(index, { rjctStpNo: v ? v : null })}
                    />
                  </td>
                  {editable && (
                    <td className={styles.stepActions}>
                      <button
                        type="button"
                        className={styles.iconButton}
                        aria-label={t('system.moveStepUp', { no: index + 1 })}
                        disabled={index === 0}
                        onClick={() => moveRow(index, -1)}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        className={styles.iconButton}
                        aria-label={t('system.moveStepDown', { no: index + 1 })}
                        disabled={index === rows.length - 1}
                        onClick={() => moveRow(index, 1)}
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        className={styles.iconButton}
                        aria-label={t('system.removeStep', { no: index + 1 })}
                        disabled={rows.length === 1}
                        onClick={() => updateRows(rows.filter((_, i) => i !== index))}
                      >
                        ✕
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {errors.steps && <p className={styles.stepsError}>{errors.steps}</p>}
      </SysFormSection>
    </SysFormModal>
  );
}

interface ApprovalProcessModalProps {
  /** null = register; otherwise the process to open. */
  atrzProcId: string | null;
  canWrite: boolean;
  onClose: () => void;
}

/** Loads the process with its steps before opening the form. */
export function ApprovalProcessModal({ atrzProcId, canWrite, onClose }: ApprovalProcessModalProps) {
  const { t } = useTranslation();
  const { data, isError, error } = useApprovalProcess(atrzProcId);
  if (atrzProcId === null)
    return <ApprovalProcessFormModal detail={null} canWrite={canWrite} onClose={onClose} />;
  if (data)
    return (
      <ApprovalProcessFormModal
        key={data.atrzProcId}
        detail={data}
        canWrite={canWrite}
        onClose={onClose}
      />
    );
  return (
    <SysFormModal open title={t('system.approvalProcessDetail')} onCancel={onClose}>
      <div className={styles.loading}>{isError ? errorMessage(error) : <LoadingSpinner />}</div>
    </SysFormModal>
  );
}
