import { useRef, useState } from 'react';
import dayjs from 'dayjs';
import ActionButton from '@/components/common/actions/ActionButton';
import AppDatePicker from '@/components/inputs/AppDatePicker';
import type { ContractKind } from '@/api/trade/brokerage-contract-api';
import { tradeProcessCode } from '@/api/trade/trade-api';
import { approverStepOf } from '@/api/common/approval-api';
import EmployeeSearchPopup from '@/features/approval/_shared/EmployeeSearchPopup';
import { Field } from './ApplicationFields';
import { bc } from './brokerage-contract-display';
import { COPY_EXTENSIONS } from './use-executed-copy';
import type { ExecutedCopyForm } from './use-executed-copy';
import form from './application-form.module.scss';
import styles from './brokerage-contract.module.scss';

/** Fully Executed Copy, Signatory and Approval Date: three rows of a `form.table`. */
export default function ExecutedCopyRows({
  kind,
  copy,
  process = 'CTRT',
  disabled,
  filePlaceholder,
  signatoryPlaceholder,
  datePlaceholder,
  chooseText = bc('chooseFile'),
  onPreview,
}: {
  kind: ContractKind;
  copy: ExecutedCopyForm;
  /** Approval line the signatory is searched in: contract, extension annex or termination. */
  process?: 'CTRT' | 'ANX' | 'END';
  disabled?: boolean;
  filePlaceholder?: string;
  signatoryPlaceholder?: string;
  datePlaceholder?: string;
  /** Label of the file button. */
  chooseText?: string;
  onPreview: (url: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [searching, setSearching] = useState(false);
  const { stored, file, errors } = copy;
  const fileName = file?.name ?? stored?.fileNm ?? '';
  const code = tradeProcessCode(kind, process);
  // Termination confirmation (design 5029:171446): white while it can be filled, and no hint under the file.
  const termination = process === 'END';
  const box = termination && !disabled ? styles.fileBox : styles.readonlyBox;

  return (
    <>
      <div className={form.row}>
        <Field label={bc('final.executedCopy')} required error={errors.file}>
          <div className={styles.pickRow}>
            <div className={box}>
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
              {chooseText}
            </ActionButton>
            <input
              ref={input}
              type="file"
              hidden
              accept={COPY_EXTENSIONS.map((extension) => `.${extension}`).join(',')}
              aria-label={bc('final.executedCopy')}
              onChange={(e) => {
                copy.choose(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </div>
          {!termination && <span className={form.hint}>{bc('final.fileHint')}</span>}
        </Field>
      </div>
      <div className={form.row}>
        <Field label={bc('final.signatory')} required error={errors.signatory}>
          <div className={styles.pickRow}>
            <div className={box}>
              {copy.signatory?.empNm ?? (
                <span className={styles.faint}>{signatoryPlaceholder}</span>
              )}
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
          {disabled && datePlaceholder ? (
            <div className={styles.readonlyBox}>
              <span className={styles.faint}>{datePlaceholder}</span>
            </div>
          ) : (
            <AppDatePicker
              className={styles.date}
              aria-label={bc('final.approvalDate')}
              format="DD-MM-YYYY"
              placeholder="DD-MM-YYYY"
              status={errors.date ? 'error' : undefined}
              disabled={disabled}
              value={copy.date}
              disabledDate={(value) => value.isAfter(dayjs(), 'day')}
              onChange={copy.pickDate}
            />
          )}
        </Field>
      </div>

      {searching && (
        <EmployeeSearchPopup
          source={{ type: 'candidates', atrzProcCd: code, stpNo: approverStepOf(code) }}
          title={bc('final.staffSearch')}
          onSelect={(employee) => {
            copy.pickSignatory(employee);
            setSearching(false);
          }}
          onClose={() => setSearching(false)}
        />
      )}
    </>
  );
}
