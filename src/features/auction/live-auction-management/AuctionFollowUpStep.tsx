import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import ActionButton from '@/components/common/actions/ActionButton';
import { SysButton } from '@/components/common/sys-ui/SysListUi';
import AppRadio from '@/components/inputs/AppRadio';
import type { AuctionFollowUp } from '@/api/auction/auction-api';
import { codeLabel } from '@/lib/i18n/code-label';
import { formatSysDateTime } from '@/utils/system-utils';
import { AUCTION_MESSAGES } from '../_shared/auction-messages';
import { CountedTextArea, InfoField, InfoRow, InfoSection, InfoTable } from '../_shared/InfoTable';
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

const signedCopyOptions = () =>
  ['RC', 'RJ'].map((value) => ({ value, label: codeLabel('auction.signedCopyStatus', value) }));
const contractOptions = () =>
  ['SG', 'RJ'].map((value) => ({ value, label: codeLabel('auction.contractStatus', value) }));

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
  const { t } = useTranslation();
  const { won } = followUp;
  const editing = form !== null;
  const signedCopy = form ? form.signedCopy : followUp.sgndCpySttsCd;
  const contract = form ? form.contract : followUp.ctrtSgnSttsCd;
  const completable = form !== null && canComplete(form, won);
  const showContract = won && signedCopy !== 'RJ';
  // The sections are numbered without the ones that do not apply.
  const depositNumber = 1 + Number(won) + Number(showContract);

  /** Row with a long text: the text area in edit mode, the saved text otherwise. */
  const textRow = (
    label: string,
    field: 'signedCopyReason' | 'contractReason' | 'memo',
    saved?: string,
  ): ReactNode => (
    <InfoRow>
      <InfoField
        label={label}
        required={editing && field !== 'memo'}
        error={errors[field]}
        look={editing ? 'control' : 'text'}
      >
        {form ? (
          <CountedTextArea
            label={label}
            max={FOLLOW_UP_TEXT_MAX}
            value={form[field]}
            invalid={Boolean(errors[field])}
            onChange={(value) => onChange({ [field]: value })}
          />
        ) : (
          saved || '-'
        )}
      </InfoField>
    </InfoRow>
  );

  return (
    <>
      {won && (
        <InfoSection
          number={1}
          title={t('auction.sections.minutesSignature')}
          actions={
            <SysButton loading={minutesLoading} onClick={onViewMinutes}>
              {t('auction.actions.viewMinutes')}
            </SysButton>
          }
        >
          <InfoTable>
            <InfoRow>
              <InfoField
                label={t('auction.fields.signedCopy')}
                required={editing}
                error={errors.signedCopy}
              >
                {form ? (
                  <AppRadio.Group
                    value={form.signedCopy}
                    options={signedCopyOptions()}
                    onChange={(e) => onChange({ signedCopy: e.target.value })}
                  />
                ) : (
                  signedCopyText(followUp)
                )}
              </InfoField>
            </InfoRow>
            {signedCopy === 'RJ' &&
              textRow(
                t('auction.fields.rejectionReason'),
                'signedCopyReason',
                followUp.sgndCpyRjctRsn,
              )}
          </InfoTable>
        </InfoSection>
      )}

      {showContract && (
        <InfoSection number={2} title={t('auction.sections.saleContract')}>
          <InfoTable>
            <InfoRow>
              <InfoField label={t('auction.fields.contractSigning')} required={editing}>
                {form ? (
                  <AppRadio.Group
                    value={form.contract}
                    options={contractOptions()}
                    disabled={form.signedCopy !== 'RC'}
                    onChange={(e) => onChange({ contract: e.target.value })}
                  />
                ) : (
                  <>
                    {contractText(followUp)}
                    {!followUp.sgndCpySttsCd && (
                      <span className={styles.muted}>
                        {'  '}
                        {t('auction.live.afterSignedCopy')}
                      </span>
                    )}
                  </>
                )}
              </InfoField>
            </InfoRow>
            {signedCopy === 'RC' &&
              contract === 'RJ' &&
              textRow(
                t('auction.fields.rejectionReason'),
                'contractReason',
                followUp.ctrtSgnRjctRsn,
              )}
          </InfoTable>
        </InfoSection>
      )}

      <InfoSection number={depositNumber} title={t('auction.fields.deposit')}>
        <InfoTable>
          <InfoRow>
            <InfoField label={t('auction.fields.processingStatus')}>
              {depositCountsText(followUp, form)}
            </InfoField>
          </InfoRow>
        </InfoTable>
      </InfoSection>

      <InfoSection
        number={depositNumber + 1}
        title={t('auction.sections.completion')}
        actions={
          editing && (
            <>
              {!completable && (
                <span className={styles.muted}>{AUCTION_MESSAGES.completeBlocked}</span>
              )}
              <ActionButton
                intent="secondary"
                appearance="outlined"
                disabled={!completable}
                loading={completing}
                onClick={onComplete}
              >
                {t('auction.actions.completeAuction')}
              </ActionButton>
            </>
          )
        }
      >
        <InfoTable>
          {followUp.cmptnDt && (
            <InfoRow>
              <InfoField label={t('auction.fields.completionDate')}>
                {formatSysDateTime(followUp.cmptnDt)}
              </InfoField>
            </InfoRow>
          )}
          {textRow(t('auction.fields.memo'), 'memo', followUp.cmptnMemoCn)}
        </InfoTable>
      </InfoSection>
    </>
  );
}
