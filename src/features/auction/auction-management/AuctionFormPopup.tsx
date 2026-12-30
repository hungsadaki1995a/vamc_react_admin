import { useState } from 'react';
import { ConfigProvider } from 'antd';
import type { Dayjs } from 'dayjs';
import ActionButton from '@/components/common/actions/ActionButton';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import AppCheckbox from '@/components/inputs/AppCheckbox';
import AppRadio from '@/components/inputs/AppRadio';
import AppSelect from '@/components/inputs/AppSelect';
import Spinbox from '@/components/inputs/Spinbox';
import TextInput from '@/components/inputs/TextInput';
import { SYS_MESSAGES } from '@/config/sys-messages';
import EmployeeSearchPopup from '@/features/approval/_shared/EmployeeSearchPopup';
import RichTextEditor from '@/features/content/_shared/RichTextEditor';
import { CollapsibleBlock } from '@/features/trade/_shared/ApplicationFields';
import { useStepBlocks } from '@/features/trade/_shared/use-step-blocks';
import { useCommonCodes } from '@/hooks/use-common-codes';
import { useFieldErrors } from '@/hooks/use-field-errors';
import { useNotify } from '@/hooks/use-notify';
import { useSysDialogs } from '@/hooks/use-sys-dialogs';
import { useAuthStore } from '@/stores/auth-store';
import {
  AUCTION_DISPLAY_LATE_ERROR,
  AUCTION_ERRORS,
  AUCTION_SCHEDULE_ERRORS,
} from '@/api/auction/auction-api';
import type { AuctionItem } from '@/api/auction/auction-api';
import { apiErrorCode, errorMessage, formatAmount } from '@/utils/system-utils';
import { NOTICE_TYPE_OPTIONS, YES_NO_OPTIONS, depositAmountOf } from '../_shared/auction-constants';
import { AUCTION_MESSAGES } from '../_shared/auction-messages';
import { AuctionFileField } from '../_shared/AuctionFiles';
import AuctionPopup from '../_shared/AuctionPopup';
import DateTimeField from '../_shared/DateTimeField';
import { EMPTY_FILE_DRAFT, fileCount } from '../_shared/file-draft';
import {
  InfoField,
  InfoRow,
  InfoSection,
  InfoTable,
  ReadonlyBox,
  SearchBox,
} from '../_shared/InfoTable';
import {
  AUCTION_FORM_LIMITS,
  AUCTION_STEP_TITLES,
  BID_INCREMENT_PRESETS,
  DEADLINE_HOUR,
  defaultDeadline,
  emptyAuctionForm,
  isPreDisplayChecked,
  scheduleErrorOf,
  toAuctionForm,
  toAuctionRequest,
  toPostingRequest,
  toRenoticeForm,
  validateAuctionForm,
  validatePostingForm,
} from './auction-form';
import type { AuctionFormField, AuctionFormState } from './auction-form';
import AuctionStepCards from './AuctionStepCards';
import AuctionSummaryCard from './AuctionSummaryCard';
import CollateralSearchPopup from './CollateralSearchPopup';
import RenoticeSearchPopup from './RenoticeSearchPopup';
import {
  useAuction,
  useAuctionCollaterals,
  useLoadAuction,
  useSaveAuction,
  useSaveAuctionPosting,
} from './use-auctions';
import type { AuctionFileDrafts } from './use-auctions';
import styles from '../_shared/auction.module.scss';

// Auction Register / Edit popup (VPA060501P01). Once approved, only Additional Information and Notice Posting
// can be edited; before that Notice Posting is inactive.

/** Public holidays, one code (yyyyMMdd) per day. */
const HOLIDAY_GROUP = 'PBLC_HLDY_DMY';
const DIALOG_ERROR_CODES: string[] = [
  ...Object.values(AUCTION_SCHEDULE_ERRORS),
  AUCTION_DISPLAY_LATE_ERROR,
];
/** Fields of the Notice Posting block; the others are in Auction Information. */
const POSTING_FIELDS: AuctionFormField[] = ['prtlPstgCnfmYn', 'auctnDcmntCnfmYn', 'expsrYn'];

const amountFormatter = (v?: number | string) =>
  v === undefined || v === null || v === '' ? '' : formatAmount(Number(v));
const amountParser = (v?: string) => Number((v ?? '').replace(/,/g, ''));

export interface AuctionFormPopupProps {
  /** null = register. */
  auctnNo: string | null;
  onClose: () => void;
  /** Called with the saved auction number after a successful save (the popup is closed by the caller). */
  onSaved: (auctnNo: string) => void;
}

export default function AuctionFormPopup({ auctnNo, onClose, onSaved }: AuctionFormPopupProps) {
  const { data: detail, isFetching, isError } = useAuction(auctnNo);
  if (auctnNo !== null && !detail) {
    return (
      <AuctionPopup title="Edit Auction" onCancel={onClose}>
        <LoadingSpinner spinning={isFetching}>
          <div className={styles.notice}>{isError ? AUCTION_MESSAGES.loadFailed : null}</div>
        </LoadingSpinner>
      </AuctionPopup>
    );
  }
  // The form mounts with the loaded auction, so its state needs no effect to follow the query.
  return <AuctionForm auction={detail ?? null} onClose={onClose} onSaved={onSaved} />;
}

function AuctionForm({
  auction,
  onClose,
  onSaved,
}: {
  auction: AuctionItem | null;
  onClose: () => void;
  onSaved: (auctnNo: string) => void;
}) {
  const { toast } = useNotify();
  const { alert } = useSysDialogs();
  const holidays = useCommonCodes(HOLIDAY_GROUP).map((code) => code.value);
  const me = useAuthStore((s) => s.user);
  const { errors, setError, clearError, clearAll, applyApiError } =
    useFieldErrors<AuctionFormField>();
  const saveAuction = useSaveAuction();
  const savePosting = useSaveAuctionPosting();
  const [values, setValues] = useState<AuctionFormState>(() =>
    auction ? toAuctionForm(auction) : emptyAuctionForm(me?.usrNm ?? ''),
  );
  const [files, setFiles] = useState<AuctionFileDrafts>({
    thumbnail: EMPTY_FILE_DRAFT,
    documents: EMPTY_FILE_DRAFT,
  });
  const loadAuction = useLoadAuction();
  const [lookup, setLookup] = useState<'staff' | 'collateral' | 'renotice' | null>(null);

  // The saved auction has no English name: it is read from the collaterals of its NPL.
  const { data: collaterals = [] } = useAuctionCollaterals(values.bndCd || null);
  const linked = collaterals.find((c) => c.cltrAstCd === values.cltrAstCd);
  const collateralEngNm = values.cltrAstEngNm || linked?.cltrAstEngNm || '';

  /** Approved: the auction information is locked. */
  const posting = Boolean(auction?.postingEditable);
  // Both blocks hold inputs once the auction is approved.
  const blocks = useStepBlocks(posting ? 1 : 0, 0);
  const editable = posting || !auction || auction.editable !== false;
  const checked = isPreDisplayChecked(values);
  const depositAmount = depositAmountOf(values.lowstBidPrc, values.granteAmtRt);
  const currency = values.crncCd || 'VND';
  /** The server accepts a re-notice only for the same NPL and collateral. */
  const targetLocked = values.renotice && values.prntAuctnNo !== '';

  const patch = (field: AuctionFormField, next: Partial<AuctionFormState>) => {
    clearError(field);
    setValues((prev) => ({ ...prev, ...next }));
  };

  /** The deadline follows the auction start until it is set by hand. */
  const changeStart = (auctnBgngDt: Dayjs | null) => {
    const { auctnBgngDt: previous, aplyEndDt } = values;
    const untouched =
      !aplyEndDt || (previous && aplyEndDt.isSame(defaultDeadline(previous, holidays), 'minute'));
    if (auctnBgngDt && untouched) clearError('aplyEndDt');
    patch('auctnBgngDt', {
      auctnBgngDt,
      aplyEndDt: auctnBgngDt && untouched ? defaultDeadline(auctnBgngDt, holidays) : aplyEndDt,
    });
  };

  /** Back to a new notice: the link to the previous auction is dropped, the copied values stay. */
  const changeType = (renotice: boolean) =>
    patch('prntAuctnNo', { renotice, prntAuctnNo: renotice ? values.prntAuctnNo : '' });

  const selectPrevious = async (previous: AuctionItem) => {
    try {
      const { data } = await loadAuction.mutateAsync(previous.auctnNo);
      clearAll();
      setValues((prev) => toRenoticeForm(data ?? previous, prev.picNm));
      setLookup(null);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  /** Unchecking a pre-display check turns Display back to N. */
  const changeCheck = (field: 'prtlPstgCnfmYn' | 'auctnDcmntCnfmYn', on: boolean) => {
    const next = { [field]: on ? 'Y' : 'N' } as Partial<AuctionFormState>;
    patch(field, on ? next : { ...next, expsrYn: 'N' });
  };

  const save = () =>
    posting && auction
      ? savePosting.mutateAsync({
          auctnNo: auction.auctnNo,
          request: toPostingRequest(values),
          files,
        })
      : saveAuction.mutateAsync({
          auctnNo: auction?.auctnNo ?? null,
          request: toAuctionRequest(values),
          files,
        });

  const handleSubmit = async () => {
    const invalid = posting
      ? validatePostingForm(values, fileCount(auction?.documentFiles, files.documents))
      : validateAuctionForm(values);
    clearAll();
    const fields = Object.keys(invalid) as AuctionFormField[];
    if (fields.length > 0) {
      fields.forEach((field) => setError(field, invalid[field] as string));
      // The errors are shown under the inputs: their block must be open.
      blocks.goTo(POSTING_FIELDS.includes(fields[0]) ? 1 : 0);
      return;
    }
    const scheduleError = posting ? undefined : scheduleErrorOf(values, holidays);
    if (scheduleError) {
      alert(scheduleError);
      return;
    }
    try {
      const response = await save();
      toast.success(auction ? SYS_MESSAGES.updated : SYS_MESSAGES.registered);
      onSaved(response.data?.auctnNo ?? auction?.auctnNo ?? '');
    } catch (error) {
      const message = errorMessage(error);
      if (DIALOG_ERROR_CODES.includes(apiErrorCode(error) ?? '')) {
        alert(message);
        return;
      }
      const handled = applyApiError(error, {
        [AUCTION_ERRORS.unknownNpl]: ['cltrAstCd', message],
        [AUCTION_ERRORS.nplHasOpenAuction]: ['cltrAstCd', message],
        [AUCTION_ERRORS.renoticeNotAllowed]: ['prntAuctnNo', message],
        [AUCTION_ERRORS.collateralNotLinked]: ['cltrAstCd', message],
        [AUCTION_ERRORS.collateralLocked]: ['cltrAstCd', message],
      });
      if (handled) blocks.goTo(0);
      else toast.error(message);
    }
  };

  const dateTimeField = (
    label: string,
    field: 'pbancBgngDt' | 'aplyEndDt' | 'auctnBgngDt' | 'auctnEndDt',
  ) => (
    <InfoField label={label} required look="control" error={errors[field]}>
      <DateTimeField
        label={label}
        value={values[field]}
        defaultHour={field === 'aplyEndDt' ? DEADLINE_HOUR : 0}
        invalid={Boolean(errors[field])}
        onChange={(date) =>
          field === 'auctnBgngDt' ? changeStart(date) : patch(field, { [field]: date })
        }
      />
    </InfoField>
  );
  const amountField = (
    field: 'lowstBidPrc' | 'lowstBidUntprc' | 'ptcpFeeAmt',
    { fixed, placeholder }: { fixed?: boolean; placeholder?: string } = {},
  ) => (
    <>
      {/* The wrapper carries the width: the input itself takes no data attribute. */}
      <div className={styles.amountInput} data-fixed={fixed || undefined}>
        <Spinbox
          className={styles.fill}
          min={0}
          controls={false}
          placeholder={placeholder}
          value={values[field]}
          status={errors[field] ? 'error' : undefined}
          formatter={amountFormatter}
          parser={amountParser}
          onChange={(v) => patch(field, { [field]: v ?? null })}
        />
      </div>
      <span className={styles.unit}>{currency}</span>
    </>
  );

  return (
    <AuctionPopup
      title={auction ? 'Edit Auction' : 'Register Auction'}
      onCancel={onClose}
      onSubmit={editable ? () => void handleSubmit() : undefined}
      submitText="Save"
      submitting={saveAuction.isPending || savePosting.isPending}
    >
      {!editable && (
        <div className={styles.warning}>
          This auction can no longer be edited (approval in progress or auction ended).
        </div>
      )}

      <AuctionSummaryCard auction={auction} picNm={values.picNm} />
      <AuctionStepCards
        auction={auction}
        phases={posting ? ['completed', 'current'] : ['current', 'next']}
        onSelect={blocks.goTo}
      />

      <CollapsibleBlock
        phase={posting ? 'completed' : 'current'}
        number={1}
        title={AUCTION_STEP_TITLES[0]}
        open={blocks.isOpen(0)}
        onToggle={() => blocks.toggle(0)}
        blockRef={blocks.keepRef(0)}
      >
        <ConfigProvider componentDisabled={posting}>
          <InfoSection number={1} title="Basic Information">
            <InfoTable>
              <InfoRow>
                <InfoField
                  label="Type"
                  required
                  look="control"
                  width={510}
                  error={errors.prntAuctnNo}
                >
                  <div className={styles.inline}>
                    <AppRadio.Group
                      value={values.renotice}
                      options={NOTICE_TYPE_OPTIONS}
                      onChange={(e) => changeType(Boolean(e.target.value))}
                    />
                    <div className={styles.grow}>
                      <SearchBox
                        label="Previous Auction No."
                        value={values.prntAuctnNo}
                        disabled={posting || !values.renotice}
                        invalid={Boolean(errors.prntAuctnNo)}
                        onOpen={() => setLookup('renotice')}
                      />
                    </div>
                  </div>
                </InfoField>
                <InfoField label="Auction Name" required look="control" error={errors.auctnNm}>
                  <TextInput
                    aria-label="Auction Name"
                    value={values.auctnNm}
                    maxLength={AUCTION_FORM_LIMITS.auctnNm}
                    status={errors.auctnNm ? 'error' : undefined}
                    onChange={(e) => patch('auctnNm', { auctnNm: e.target.value })}
                  />
                </InfoField>
              </InfoRow>
            </InfoTable>
          </InfoSection>

          <InfoSection number={2} title="Auction Information">
            <InfoTable>
              <InfoRow>
                <InfoField
                  label="Auction Staff in Charge"
                  required
                  look="control"
                  error={errors.picNm}
                >
                  <SearchBox
                    label="Auction Staff in Charge"
                    value={values.picNm}
                    disabled={posting}
                    invalid={Boolean(errors.picNm)}
                    onOpen={() => setLookup('staff')}
                  />
                </InfoField>
              </InfoRow>
              <InfoRow>
                <InfoField
                  label="Collateral Registration"
                  required
                  look="control"
                  error={errors.cltrAstCd}
                  hint={
                    targetLocked && !posting
                      ? 'A re-notice keeps the collateral of the previous auction.'
                      : undefined
                  }
                >
                  <SearchBox
                    label="Collateral"
                    value={values.cltrAstCd}
                    placeholder="Register a collateral"
                    disabled={posting || targetLocked}
                    invalid={Boolean(errors.cltrAstCd)}
                    onOpen={() => setLookup('collateral')}
                  />
                </InfoField>
              </InfoRow>
              <InfoRow>
                <InfoField label="Collateral Code" look="box">
                  {values.cltrAstCd}
                </InfoField>
              </InfoRow>
              <InfoRow>
                <InfoField label="Collateral (VN)" look="box">
                  {values.cltrAstNm}
                </InfoField>
              </InfoRow>
              <InfoRow>
                <InfoField label="Collateral (EN)" look="box">
                  {collateralEngNm}
                </InfoField>
              </InfoRow>
              {values.bndCds.length > 1 && (
                <InfoRow>
                  <InfoField
                    label="NPL"
                    required
                    look="control"
                    error={errors.bndCd}
                    hint="The collateral secures several NPLs."
                  >
                    <AppSelect
                      aria-label="NPL"
                      value={values.bndCd || undefined}
                      options={values.bndCds.map((code) => ({ value: code, label: code }))}
                      status={errors.bndCd ? 'error' : undefined}
                      onChange={(v) => patch('bndCd', { bndCd: String(v ?? '') })}
                    />
                  </InfoField>
                </InfoRow>
              )}
            </InfoTable>
          </InfoSection>

          <InfoSection number={3} title="Amount, Bid Conditions">
            <InfoTable>
              <InfoRow>
                <InfoField
                  label="Starting Price"
                  required
                  look="control"
                  error={errors.lowstBidPrc}
                >
                  <div className={styles.inline}>{amountField('lowstBidPrc')}</div>
                </InfoField>
                <InfoField
                  label="Deposit Rate (%)"
                  required
                  look="control"
                  error={errors.granteAmtRt}
                >
                  <Spinbox
                    className={`${styles.fill} ${styles.rate}`}
                    min={0}
                    max={100}
                    precision={2}
                    value={values.granteAmtRt}
                    status={errors.granteAmtRt ? 'error' : undefined}
                    onChange={(v) => patch('granteAmtRt', { granteAmtRt: v ?? null })}
                  />
                </InfoField>
                <InfoField label="Deposit Amount" look="control">
                  <div className={styles.inline}>
                    <ReadonlyBox>
                      {depositAmount === undefined ? '' : formatAmount(depositAmount)}
                    </ReadonlyBox>
                    <span className={styles.unit}>{currency}</span>
                  </div>
                </InfoField>
              </InfoRow>
              <InfoRow>
                <InfoField
                  label="Participation Fee"
                  required
                  look="control"
                  error={errors.ptcpFeeAmt}
                >
                  <div className={styles.inline}>
                    {amountField('ptcpFeeAmt', {
                      fixed: true,
                      placeholder: '0 = no participation fee',
                    })}
                  </div>
                </InfoField>
              </InfoRow>
              <InfoRow>
                <InfoField
                  label="Bid Increment"
                  required
                  look="control"
                  error={errors.lowstBidUntprc}
                >
                  <div className={styles.inline}>
                    {amountField('lowstBidUntprc', {
                      fixed: true,
                      placeholder: 'Enter directly or select a preset button',
                    })}
                    {BID_INCREMENT_PRESETS.map((amount) => (
                      <ActionButton
                        key={amount}
                        className={styles.lightButton}
                        intent="secondary"
                        appearance="outlined"
                        onClick={() =>
                          patch('lowstBidUntprc', {
                            lowstBidUntprc: (values.lowstBidUntprc ?? 0) + amount,
                          })
                        }
                      >
                        +{formatAmount(amount)} {currency}
                      </ActionButton>
                    ))}
                  </div>
                </InfoField>
              </InfoRow>
            </InfoTable>
          </InfoSection>

          <InfoSection number={4} title="Auction Schedule">
            <InfoTable>
              <InfoRow>
                {dateTimeField('Notice Start', 'pbancBgngDt')}
                {dateTimeField('Application Deadline', 'aplyEndDt')}
              </InfoRow>
              <InfoRow>
                {dateTimeField('Auction Start', 'auctnBgngDt')}
                {dateTimeField('Auction End', 'auctnEndDt')}
              </InfoRow>
            </InfoTable>
          </InfoSection>
        </ConfigProvider>

        <InfoSection number={5} title="Additional Information">
          <InfoTable>
            <InfoRow>
              <InfoField
                label="Register Thumbnail"
                look="control"
                hint={AUCTION_MESSAGES.thumbnailHint}
              >
                <AuctionFileField
                  kind="THUMBNAIL"
                  files={auction?.thumbnailFiles}
                  draft={files.thumbnail}
                  onChange={(thumbnail) => setFiles((prev) => ({ ...prev, thumbnail }))}
                />
              </InfoField>
            </InfoRow>
            <InfoRow>
              <InfoField label="Auction Rules, Notice" look="control">
                <AuctionFileField
                  kind="DOCUMENT"
                  files={auction?.documentFiles}
                  draft={files.documents}
                  onChange={(documents) => setFiles((prev) => ({ ...prev, documents }))}
                />
              </InfoField>
            </InfoRow>
            <InfoRow>
              <InfoField label="Details" look="control" error={errors.infoRlsCn}>
                <div className={styles.details}>
                  <RichTextEditor
                    ariaLabel="Details"
                    maxLength={AUCTION_FORM_LIMITS.infoRlsCn}
                    value={values.infoRlsCn}
                    invalid={Boolean(errors.infoRlsCn)}
                    onChange={(infoRlsCn) => patch('infoRlsCn', { infoRlsCn })}
                  />
                </div>
              </InfoField>
            </InfoRow>
          </InfoTable>
        </InfoSection>
      </CollapsibleBlock>

      <CollapsibleBlock
        phase={posting ? 'current' : 'disabled'}
        number={2}
        title={AUCTION_STEP_TITLES[1]}
        open={blocks.isOpen(1)}
        disabled={!posting}
        onToggle={() => blocks.toggle(1)}
        blockRef={blocks.keepRef(1)}
      >
        <InfoSection number={1} title="Pre-display Check">
          <InfoTable>
            <InfoRow>
              <InfoField label="Portal Posting" required>
                <AppCheckbox
                  checked={values.prtlPstgCnfmYn === 'Y'}
                  onChange={(e) => changeCheck('prtlPstgCnfmYn', e.target.checked)}
                >
                  {AUCTION_MESSAGES.postedOnPortal}
                </AppCheckbox>
              </InfoField>
            </InfoRow>
            <InfoRow>
              <InfoField label="Auction Documents" required error={errors.auctnDcmntCnfmYn}>
                <AppCheckbox
                  checked={values.auctnDcmntCnfmYn === 'Y'}
                  onChange={(e) => changeCheck('auctnDcmntCnfmYn', e.target.checked)}
                >
                  {AUCTION_MESSAGES.documentsAttached}
                </AppCheckbox>
              </InfoField>
            </InfoRow>
          </InfoTable>
        </InfoSection>
        <InfoSection number={2} title="Display">
          <InfoTable>
            <InfoRow>
              <InfoField
                label="Display"
                required
                hint={checked ? undefined : AUCTION_MESSAGES.displayNotChecked}
              >
                <AppRadio.Group
                  value={values.expsrYn}
                  options={YES_NO_OPTIONS.map((option) =>
                    option.value === 'Y' && !checked ? { ...option, disabled: true } : option,
                  )}
                  onChange={(e) => patch('expsrYn', { expsrYn: e.target.value as 'Y' | 'N' })}
                />
              </InfoField>
            </InfoRow>
          </InfoTable>
        </InfoSection>
      </CollapsibleBlock>

      {lookup === 'renotice' && (
        <RenoticeSearchPopup
          loading={loadAuction.isPending}
          onClose={() => setLookup(null)}
          onSelect={(previous) => void selectPrevious(previous)}
        />
      )}
      {lookup === 'staff' && (
        <EmployeeSearchPopup
          source={{ type: 'employees' }}
          title="Staff in Charge Search"
          onSelect={(staff) => {
            patch('picNm', { picNm: staff.empNm });
            setLookup(null);
          }}
          onClose={() => setLookup(null)}
        />
      )}
      {lookup === 'collateral' && (
        <CollateralSearchPopup
          onClose={() => setLookup(null)}
          onSelect={(collateral) => {
            const bndCds = collateral.bndCds ?? [];
            clearError('bndCd');
            patch('cltrAstCd', {
              cltrAstCd: collateral.cltrAstCd,
              cltrAstNm: collateral.cltrAstNm ?? '',
              cltrAstEngNm: collateral.cltrAstEngNm ?? '',
              bndCds,
              bndCd: bndCds.length === 1 ? bndCds[0] : '',
            });
            setLookup(null);
          }}
        />
      )}
    </AuctionPopup>
  );
}
