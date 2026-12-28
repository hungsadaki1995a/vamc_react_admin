import { useState } from 'react';
import { ConfigProvider } from 'antd';
import type { Dayjs } from 'dayjs';
import ActionButton from '@/components/common/actions/ActionButton';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import AppCheckbox from '@/components/inputs/AppCheckbox';
import AppDatePicker from '@/components/inputs/AppDatePicker';
import AppRadio from '@/components/inputs/AppRadio';
import AppSelect from '@/components/inputs/AppSelect';
import Spinbox from '@/components/inputs/Spinbox';
import TextArea from '@/components/inputs/TextArea';
import TextInput from '@/components/inputs/TextInput';
import {
  SysField,
  SysFieldGrid,
  SysFormModal,
  SysFormSection,
} from '@/components/common/sys-ui/SysFormUi';
import { SYS_DATETIME_FORMAT } from '@/config/sys-constants';
import { SYS_MESSAGES } from '@/config/sys-messages';
import EmployeeSearchPopup from '@/features/approval/_shared/EmployeeSearchPopup';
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
import { EMPTY_FILE_DRAFT, fileCount } from '../_shared/file-draft';
import {
  AUCTION_FORM_LIMITS,
  BID_INCREMENT_PRESETS,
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
const TIME_PICKER = { format: 'HH:mm', minuteStep: 15 } as const;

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
      <SysFormModal open title="Edit Auction" width={1100} onCancel={onClose}>
        <LoadingSpinner spinning={isFetching}>
          <div className={styles.notice}>{isError ? AUCTION_MESSAGES.loadFailed : null}</div>
        </LoadingSpinner>
      </SysFormModal>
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
      if (!handled) toast.error(message);
    }
  };

  const dateTimeField = (field: 'pbancBgngDt' | 'aplyEndDt' | 'auctnBgngDt' | 'auctnEndDt') => (
    <AppDatePicker
      className={styles.fill}
      showTime={TIME_PICKER}
      format={SYS_DATETIME_FORMAT}
      value={values[field]}
      status={errors[field] ? 'error' : undefined}
      onChange={(date: Dayjs | null) =>
        field === 'auctnBgngDt' ? changeStart(date) : patch(field, { [field]: date })
      }
    />
  );
  const amountField = (field: 'lowstBidPrc' | 'lowstBidUntprc' | 'ptcpFeeAmt') => (
    <Spinbox
      className={styles.amountInput}
      min={0}
      controls={false}
      value={values[field]}
      status={errors[field] ? 'error' : undefined}
      formatter={amountFormatter}
      parser={amountParser}
      onChange={(v) => patch(field, { [field]: v ?? null })}
    />
  );

  return (
    <SysFormModal
      open
      title={auction ? 'Edit Auction' : 'Register Auction'}
      width={1100}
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

      <AuctionSummaryCard auction={auction} />
      <AuctionStepCards auction={auction} />

      <ConfigProvider componentDisabled={posting}>
        <SysFormSection title="Basic Information">
          <SysFieldGrid columns={2} labelWidth={150}>
            <SysField label="Type" required>
              <AppRadio.Group
                value={values.renotice}
                options={NOTICE_TYPE_OPTIONS}
                onChange={(e) => changeType(Boolean(e.target.value))}
              />
            </SysField>
            <SysField
              label="Previous Auction No."
              required={values.renotice}
              error={errors.prntAuctnNo}
            >
              <div className={styles.inline}>
                <TextInput
                  className={styles.inlineGrow}
                  readOnly
                  disabled={posting || !values.renotice}
                  placeholder={values.renotice ? 'Search the previous auction' : '-'}
                  value={values.prntAuctnNo}
                  status={errors.prntAuctnNo ? 'error' : undefined}
                />
                <ActionButton
                  action="search"
                  intent="quaternary"
                  appearance="outlined"
                  disabled={posting || !values.renotice}
                  onClick={() => setLookup('renotice')}
                >
                  Search
                </ActionButton>
              </div>
            </SysField>
            <SysField label="Auction Name" required span="full" error={errors.auctnNm}>
              <TextInput
                value={values.auctnNm}
                maxLength={AUCTION_FORM_LIMITS.auctnNm}
                status={errors.auctnNm ? 'error' : undefined}
                onChange={(e) => patch('auctnNm', { auctnNm: e.target.value })}
              />
            </SysField>
          </SysFieldGrid>
        </SysFormSection>

        <SysFormSection title="Auction Information">
          <SysFieldGrid columns={2} labelWidth={150}>
            <SysField label="Auction Staff in Charge" required error={errors.picNm}>
              <div className={styles.inline}>
                <TextInput
                  className={styles.inlineGrow}
                  readOnly
                  value={values.picNm}
                  status={errors.picNm ? 'error' : undefined}
                />
                <ActionButton
                  action="search"
                  intent="quaternary"
                  appearance="outlined"
                  onClick={() => setLookup('staff')}
                >
                  Search
                </ActionButton>
              </div>
            </SysField>
            <SysField
              label="Collateral Registration"
              required
              error={errors.cltrAstCd}
              hint={
                targetLocked
                  ? 'A re-notice keeps the collateral of the previous auction.'
                  : undefined
              }
            >
              <ActionButton
                action="search"
                intent="quaternary"
                appearance="outlined"
                disabled={posting || targetLocked}
                onClick={() => setLookup('collateral')}
              >
                Search
              </ActionButton>
            </SysField>
            <SysField label="Collateral Code">
              <TextInput readOnly placeholder="-" value={values.cltrAstCd} />
            </SysField>
            <SysField label="Collateral (VN)">
              <TextInput readOnly placeholder="-" value={values.cltrAstNm} />
            </SysField>
            <SysField label="Collateral (EN)">
              <TextInput readOnly placeholder="-" value={collateralEngNm} />
            </SysField>
            {values.bndCds.length > 1 && (
              <SysField
                label="NPL"
                required
                error={errors.bndCd}
                hint="The collateral secures several NPLs."
              >
                <AppSelect
                  className={styles.fill}
                  value={values.bndCd || undefined}
                  options={values.bndCds.map((code) => ({ value: code, label: code }))}
                  status={errors.bndCd ? 'error' : undefined}
                  onChange={(v) => patch('bndCd', { bndCd: String(v ?? '') })}
                />
              </SysField>
            )}
          </SysFieldGrid>
        </SysFormSection>

        <SysFormSection title="Amount, Bid Conditions">
          <SysFieldGrid columns={2} labelWidth={150}>
            <SysField label="Starting Price" required span="full" error={errors.lowstBidPrc}>
              <div className={styles.inline}>
                {amountField('lowstBidPrc')}
                <span className={styles.unit}>{currency}</span>
              </div>
            </SysField>
            <SysField label="Deposit Rate (%)" required error={errors.granteAmtRt}>
              <Spinbox
                className={styles.amountInput}
                min={0}
                max={100}
                precision={2}
                value={values.granteAmtRt}
                status={errors.granteAmtRt ? 'error' : undefined}
                onChange={(v) => patch('granteAmtRt', { granteAmtRt: v ?? null })}
              />
            </SysField>
            <SysField label="Deposit Amount" hint="Starting Price × Deposit Rate">
              <div className={styles.inline}>
                <TextInput
                  className={styles.inlineGrow}
                  variant="sum"
                  readOnly
                  value={depositAmount === undefined ? '' : formatAmount(depositAmount)}
                />
                <span className={styles.unit}>{currency}</span>
              </div>
            </SysField>
            <SysField
              label="Participation Fee"
              required
              span="full"
              error={errors.ptcpFeeAmt}
              hint="0 = no participation fee"
            >
              <div className={styles.inline}>
                {amountField('ptcpFeeAmt')}
                <span className={styles.unit}>{currency}</span>
              </div>
            </SysField>
            <SysField label="Bid Increment" required span="full" error={errors.lowstBidUntprc}>
              <div className={styles.inline}>
                {amountField('lowstBidUntprc')}
                <span className={styles.unit}>{currency}</span>
                {BID_INCREMENT_PRESETS.map((amount) => (
                  <ActionButton
                    key={amount}
                    size="small"
                    intent="quaternary"
                    appearance="outlined"
                    onClick={() =>
                      patch('lowstBidUntprc', {
                        lowstBidUntprc: (values.lowstBidUntprc ?? 0) + amount,
                      })
                    }
                  >
                    +{formatAmount(amount)}
                  </ActionButton>
                ))}
              </div>
            </SysField>
          </SysFieldGrid>
        </SysFormSection>

        <SysFormSection title="Auction Schedule">
          <SysFieldGrid columns={2} labelWidth={150}>
            <SysField label="Notice Start" required error={errors.pbancBgngDt}>
              {dateTimeField('pbancBgngDt')}
            </SysField>
            <SysField label="Application Deadline" required error={errors.aplyEndDt}>
              {dateTimeField('aplyEndDt')}
            </SysField>
            <SysField label="Auction Start" required error={errors.auctnBgngDt}>
              {dateTimeField('auctnBgngDt')}
            </SysField>
            <SysField label="Auction End" required error={errors.auctnEndDt}>
              {dateTimeField('auctnEndDt')}
            </SysField>
          </SysFieldGrid>
        </SysFormSection>
      </ConfigProvider>

      <SysFormSection title="Additional Information">
        <SysFieldGrid columns={2} labelWidth={150}>
          <SysField label="Register Thumbnail" span="full" hint={AUCTION_MESSAGES.thumbnailHint}>
            <AuctionFileField
              kind="THUMBNAIL"
              files={auction?.thumbnailFiles}
              draft={files.thumbnail}
              onChange={(thumbnail) => setFiles((prev) => ({ ...prev, thumbnail }))}
            />
          </SysField>
          <SysField label="Auction Rules, Notice" span="full">
            <AuctionFileField
              kind="DOCUMENT"
              files={auction?.documentFiles}
              draft={files.documents}
              onChange={(documents) => setFiles((prev) => ({ ...prev, documents }))}
            />
          </SysField>
          <SysField label="Details" span="full" error={errors.infoRlsCn}>
            <TextArea
              className={styles.counted}
              rows={6}
              showCount
              maxLength={AUCTION_FORM_LIMITS.infoRlsCn}
              value={values.infoRlsCn}
              status={errors.infoRlsCn ? 'error' : undefined}
              onChange={(e) => patch('infoRlsCn', { infoRlsCn: e.target.value })}
            />
          </SysField>
        </SysFieldGrid>
      </SysFormSection>

      <ConfigProvider componentDisabled={!posting}>
        <SysFormSection title="Notice Posting">
          <SysFieldGrid columns={2} labelWidth={150}>
            <SysField label="Portal Posting" required>
              <AppCheckbox
                checked={values.prtlPstgCnfmYn === 'Y'}
                onChange={(e) => changeCheck('prtlPstgCnfmYn', e.target.checked)}
              >
                {AUCTION_MESSAGES.postedOnPortal}
              </AppCheckbox>
            </SysField>
            <SysField label="Auction Documents" required error={errors.auctnDcmntCnfmYn}>
              <AppCheckbox
                checked={values.auctnDcmntCnfmYn === 'Y'}
                onChange={(e) => changeCheck('auctnDcmntCnfmYn', e.target.checked)}
              >
                {AUCTION_MESSAGES.documentsAttached}
              </AppCheckbox>
            </SysField>
            <SysField
              label="Display"
              required
              span="full"
              hint={checked ? undefined : AUCTION_MESSAGES.displayNotChecked}
            >
              <AppRadio.Group
                value={values.expsrYn}
                options={YES_NO_OPTIONS.map((option) =>
                  option.value === 'Y' && !checked ? { ...option, disabled: true } : option,
                )}
                onChange={(e) => patch('expsrYn', { expsrYn: e.target.value as 'Y' | 'N' })}
              />
            </SysField>
          </SysFieldGrid>
        </SysFormSection>
      </ConfigProvider>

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
    </SysFormModal>
  );
}
