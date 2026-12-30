import AppRadio from '@/components/inputs/AppRadio';
import TextArea from '@/components/inputs/TextArea';
import { SysField, SysFieldGrid, SysFormSection } from '@/components/common/sys-ui/SysFormUi';
import { SysButton } from '@/components/common/sys-ui/SysListUi';
import type { AuctionFollowUp } from '@/api/auction/auction-api';
import { formatSysDateTime } from '@/utils/system-utils';
import { AUCTION_MESSAGES } from '../_shared/auction-messages';
import {
  FOLLOW_UP_TEXT_MAX,
  canComplete,
  contractText,
  depositCountsText,
  signedCopyText,
} from './follow-up-form';
import type { FollowUpErrors, FollowUpForm } from './follow-up-form';
import styles from '../_shared/auction.module.scss';

// Step 4 of the Live Auction Management Detail popup (VPA060503P01): signed copy of the minutes, sale and
// purchase contract, deposit counts and completion. The popup owns the form and the requests.

const SIGNED_COPY_OPTIONS = [
  { value: 'RC', label: 'Received' },
  { value: 'RJ', label: 'Rejected' },
];
const CONTRACT_OPTIONS = [
  { value: 'SG', label: 'Signed' },
  { value: 'RJ', label: 'Rejected' },
];

export interface AuctionFollowUpStepProps {
  followUp: AuctionFollowUp;
  /** null = view mode. */
  form: FollowUpForm | null;
  errors: FollowUpErrors;
  completing: boolean;
  minutesLoading: boolean;
  onChange: (next: Partial<FollowUpForm>) => void;
  onComplete: () => void;
  onViewMinutes: () => void;
}

export default function AuctionFollowUpStep({
  followUp,
  form,
  errors,
  completing,
  minutesLoading,
  onChange,
  onComplete,
  onViewMinutes,
}: AuctionFollowUpStepProps) {
  const { won } = followUp;
  const signedCopy = form ? form.signedCopy : followUp.sgndCpySttsCd;
  const contract = form ? form.contract : followUp.ctrtSgnSttsCd;
  const completable = form !== null && canComplete(form, won);

  const textArea = (field: 'signedCopyReason' | 'contractReason' | 'memo', value: string) => (
    <TextArea
      className={styles.counted}
      rows={3}
      showCount
      maxLength={FOLLOW_UP_TEXT_MAX}
      value={value}
      status={errors[field] ? 'error' : undefined}
      onChange={(e) => onChange({ [field]: e.target.value })}
    />
  );

  return (
    <>
      {won && (
        <SysFormSection
          title="Auction Minutes Signature"
          actions={
            <SysButton loading={minutesLoading} onClick={onViewMinutes}>
              View Auction Minutes
            </SysButton>
          }
        >
          <SysFieldGrid columns={1} labelWidth={170}>
            <SysField label="Signed Copy" required={form !== null} error={errors.signedCopy}>
              {form ? (
                <AppRadio.Group
                  value={form.signedCopy}
                  options={SIGNED_COPY_OPTIONS}
                  onChange={(e) => onChange({ signedCopy: e.target.value })}
                />
              ) : (
                signedCopyText(followUp)
              )}
            </SysField>
            {signedCopy === 'RJ' && (
              <SysField
                label="Rejection Reason"
                required={form !== null}
                error={errors.signedCopyReason}
              >
                {form ? (
                  textArea('signedCopyReason', form.signedCopyReason)
                ) : (
                  <span className={styles.multiline}>{followUp.sgndCpyRjctRsn || '-'}</span>
                )}
              </SysField>
            )}
          </SysFieldGrid>
        </SysFormSection>
      )}

      {won && signedCopy !== 'RJ' && (
        <SysFormSection title="Sale and Purchase Contract">
          <SysFieldGrid columns={1} labelWidth={170}>
            <SysField label="Contract Signing">
              {form ? (
                <AppRadio.Group
                  value={form.contract}
                  options={CONTRACT_OPTIONS}
                  disabled={form.signedCopy !== 'RC'}
                  onChange={(e) => onChange({ contract: e.target.value })}
                />
              ) : (
                contractText(followUp)
              )}
            </SysField>
            {signedCopy === 'RC' && contract === 'RJ' && (
              <SysField
                label="Rejection Reason"
                required={form !== null}
                error={errors.contractReason}
              >
                {form ? (
                  textArea('contractReason', form.contractReason)
                ) : (
                  <span className={styles.multiline}>{followUp.ctrtSgnRjctRsn || '-'}</span>
                )}
              </SysField>
            )}
          </SysFieldGrid>
        </SysFormSection>
      )}

      <SysFormSection title="Deposit">
        <SysFieldGrid columns={1} labelWidth={170}>
          <SysField label="Processing Status">{depositCountsText(followUp, form)}</SysField>
        </SysFieldGrid>
      </SysFormSection>

      <SysFormSection
        title="Auction Completed"
        actions={
          form && (
            <div className={styles.rowActions}>
              {!completable && (
                <span className={styles.muted}>{AUCTION_MESSAGES.completeBlocked}</span>
              )}
              <SysButton
                look="navy"
                disabled={!completable}
                loading={completing}
                onClick={onComplete}
              >
                Complete Auction
              </SysButton>
            </div>
          )
        }
      >
        <SysFieldGrid columns={1} labelWidth={170}>
          {followUp.cmptnDt && (
            <SysField label="Completion Date">{formatSysDateTime(followUp.cmptnDt)}</SysField>
          )}
          <SysField label="Memo">
            {form ? (
              textArea('memo', form.memo)
            ) : (
              <span className={styles.multiline}>{followUp.cmptnMemoCn || '-'}</span>
            )}
          </SysField>
        </SysFieldGrid>
      </SysFormSection>
    </>
  );
}
