import { useState } from 'react';
import { useTranslation } from 'react-i18next';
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
import { apiErrorCode, errorMessage } from '@/utils/system-utils';
import {
  DECIMAL_SEPARATOR,
  amountText,
  noticeTypeOptions,
  parseNumber,
  yesNoOptions,
  depositAmountOf,
} from '../_shared/auction-constants';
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
  auctionStepTitles,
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
import { AUCTION_APPROVER_SOURCE } from './auction-approver';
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

/** Request fields with an input that shows its error. */
const FORM_FIELD_MAP = Object.fromEntries(
  (
    [
      'prntAuctnNo',
      'auctnNm',
      'picNm',
      'noticeApproverEmpNo',
      'cltrAstCd',
      'bndCd',
      'lowstBidPrc',
      'lowstBidUntprc',
      'granteAmtRt',
      'ptcpFeeAmt',
      'pbancBgngDt',
      'aplyEndDt',
      'auctnBgngDt',
      'auctnEndDt',
      'infoRlsCn',
      'auctnDcmntCnfmYn',
    ] satisfies AuctionFormField[]
  ).map((field) => [field, field]),
) as Partial<Record<string, AuctionFormField>>;

const amountFormatter = (v?: number | string) =>
  v === undefined || v === null || v === '' ? '' : amountText(Number(v));

export interface AuctionFormPopupProps {
  /** null = register. */
  auctnNo: string | null;
  onClose: () => void;
  /** Called with the saved auction number after a successful save (the popup is closed by the caller). */
  onSaved: (auctnNo: string) => void;
}

export default function AuctionFormPopup({ auctnNo, onClose, onSaved }: AuctionFormPopupProps) {
  const { t } = useTranslation();
  const { data: detail, isFetching, isError } = useAuction(auctnNo);
  if (auctnNo !== null && !detail) {
    return (
      <AuctionPopup title={t('auction.titles.editAuction')} onCancel={onClose}>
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
  const { t } = useTranslation();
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
  const [lookup, setLookup] = useState<'staff' | 'approver' | 'collateral' | 'renotice' | null>(
    null,
  );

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
      setValues((prev) => toRenoticeForm(data ?? previous, prev));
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
      const codes = {
        [AUCTION_ERRORS.unknownNpl]: ['cltrAstCd', message],
        [AUCTION_ERRORS.nplHasOpenAuction]: ['cltrAstCd', message],
        [AUCTION_ERRORS.renoticeNotAllowed]: ['prntAuctnNo', message],
        [AUCTION_ERRORS.collateralNotLinked]: ['cltrAstCd', message],
        [AUCTION_ERRORS.collateralLocked]: ['cltrAstCd', message],
      } satisfies Record<string, [AuctionFormField, string]>;
      // A message about no single input (e.g. the whole schedule) has no place in the form: it is toasted.
      if (applyApiError(error, codes, FORM_FIELD_MAP)) blocks.goTo(0);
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
          parser={parseNumber}
          onChange={(v) => patch(field, { [field]: v ?? null })}
        />
      </div>
      <span className={styles.unit}>{currency}</span>
    </>
  );

  return (
    <AuctionPopup
      title={auction ? t('auction.titles.editAuction') : t('auction.titles.registerAuction')}
      onCancel={onClose}
      onSubmit={editable ? () => void handleSubmit() : undefined}
      submitText={t('common.save')}
      submitting={saveAuction.isPending || savePosting.isPending}
    >
      {!editable && <div className={styles.warning}>{t('auction.form.locked')}</div>}

      <AuctionSummaryCard auction={auction} picNm={values.picNm} />
      <AuctionStepCards
        auction={auction}
        phases={posting ? ['completed', 'current'] : ['current', 'next']}
        onSelect={blocks.goTo}
      />

      <CollapsibleBlock
        phase={posting ? 'completed' : 'current'}
        number={1}
        title={auctionStepTitles()[0]}
        open={blocks.isOpen(0)}
        onToggle={() => blocks.toggle(0)}
        blockRef={blocks.keepRef(0)}
      >
        <ConfigProvider componentDisabled={posting}>
          <InfoSection number={1} title={t('auction.sections.basicInformation')}>
            <InfoTable>
              <InfoRow>
                <InfoField
                  label={t('auction.fields.type')}
                  required
                  look="control"
                  width={510}
                  error={errors.prntAuctnNo}
                >
                  <div className={styles.inline}>
                    <AppRadio.Group
                      value={values.renotice}
                      options={noticeTypeOptions()}
                      onChange={(e) => changeType(Boolean(e.target.value))}
                    />
                    <div className={styles.grow}>
                      <SearchBox
                        label={t('auction.fields.previousAuctionNo')}
                        value={values.prntAuctnNo}
                        disabled={posting || !values.renotice}
                        invalid={Boolean(errors.prntAuctnNo)}
                        onOpen={() => setLookup('renotice')}
                      />
                    </div>
                  </div>
                </InfoField>
                <InfoField
                  label={t('auction.fields.auctionName')}
                  required
                  look="control"
                  error={errors.auctnNm}
                >
                  <TextInput
                    aria-label={t('auction.fields.auctionName')}
                    value={values.auctnNm}
                    maxLength={AUCTION_FORM_LIMITS.auctnNm}
                    status={errors.auctnNm ? 'error' : undefined}
                    onChange={(e) => patch('auctnNm', { auctnNm: e.target.value })}
                  />
                </InfoField>
              </InfoRow>
            </InfoTable>
          </InfoSection>

          <InfoSection number={2} title={t('auction.sections.auctionInformation')}>
            <InfoTable>
              <InfoRow>
                <InfoField
                  label={t('auction.fields.auctionStaff')}
                  required
                  look="control"
                  error={errors.picNm}
                >
                  <SearchBox
                    label={t('auction.fields.auctionStaff')}
                    value={values.picNm}
                    disabled={posting}
                    invalid={Boolean(errors.picNm)}
                    onOpen={() => setLookup('staff')}
                  />
                </InfoField>
              </InfoRow>
              <InfoRow>
                <InfoField
                  label={t('auction.fields.approver')}
                  required
                  look="control"
                  error={errors.noticeApproverEmpNo}
                >
                  <SearchBox
                    label={t('auction.fields.approver')}
                    value={values.noticeApproverNm}
                    placeholder={t('auction.form.selectApprover')}
                    disabled={posting}
                    invalid={Boolean(errors.noticeApproverEmpNo)}
                    onOpen={() => setLookup('approver')}
                  />
                </InfoField>
              </InfoRow>
              <InfoRow>
                <InfoField
                  label={t('auction.fields.collateralRegistration')}
                  required
                  look="control"
                  error={errors.cltrAstCd}
                  hint={targetLocked && !posting ? t('auction.form.renoticeCollateral') : undefined}
                >
                  <SearchBox
                    label={t('auction.fields.collateral')}
                    value={values.cltrAstCd}
                    placeholder={t('auction.form.registerCollateral')}
                    disabled={posting || targetLocked}
                    invalid={Boolean(errors.cltrAstCd)}
                    onOpen={() => setLookup('collateral')}
                  />
                </InfoField>
              </InfoRow>
              <InfoRow>
                <InfoField label={t('auction.fields.collateralCode')} look="box">
                  {values.cltrAstCd}
                </InfoField>
              </InfoRow>
              <InfoRow>
                <InfoField label={t('auction.fields.collateralVn')} look="box">
                  {values.cltrAstNm}
                </InfoField>
              </InfoRow>
              <InfoRow>
                <InfoField label={t('auction.fields.collateralEn')} look="box">
                  {collateralEngNm}
                </InfoField>
              </InfoRow>
              {values.bndCds.length > 1 && (
                <InfoRow>
                  <InfoField
                    label={t('auction.fields.npl')}
                    required
                    look="control"
                    error={errors.bndCd}
                    hint={t('auction.form.severalNpls')}
                  >
                    <AppSelect
                      aria-label={t('auction.fields.npl')}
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

          <InfoSection number={3} title={t('auction.sections.amountConditions')}>
            <InfoTable>
              <InfoRow>
                <InfoField
                  label={t('auction.fields.startingPrice')}
                  required
                  look="control"
                  error={errors.lowstBidPrc}
                >
                  <div className={styles.inline}>{amountField('lowstBidPrc')}</div>
                </InfoField>
                <InfoField
                  label={t('auction.fields.depositRatePercent')}
                  required
                  look="control"
                  error={errors.granteAmtRt}
                >
                  <Spinbox
                    className={`${styles.fill} ${styles.rate}`}
                    min={0}
                    max={100}
                    precision={2}
                    decimalSeparator={DECIMAL_SEPARATOR}
                    value={values.granteAmtRt}
                    status={errors.granteAmtRt ? 'error' : undefined}
                    onChange={(v) => patch('granteAmtRt', { granteAmtRt: v ?? null })}
                  />
                </InfoField>
                <InfoField label={t('auction.fields.depositAmount')} look="control">
                  <div className={styles.inline}>
                    <ReadonlyBox>
                      {depositAmount === undefined ? '' : amountText(depositAmount)}
                    </ReadonlyBox>
                    <span className={styles.unit}>{currency}</span>
                  </div>
                </InfoField>
              </InfoRow>
              <InfoRow>
                <InfoField
                  label={t('auction.fields.participationFee')}
                  required
                  look="control"
                  error={errors.ptcpFeeAmt}
                >
                  <div className={styles.inline}>
                    {amountField('ptcpFeeAmt', {
                      fixed: true,
                      placeholder: t('auction.form.noFee'),
                    })}
                  </div>
                </InfoField>
              </InfoRow>
              <InfoRow>
                <InfoField
                  label={t('auction.fields.bidIncrement')}
                  required
                  look="control"
                  error={errors.lowstBidUntprc}
                >
                  <div className={styles.inline}>
                    {amountField('lowstBidUntprc', {
                      fixed: true,
                      placeholder: t('auction.form.incrementPlaceholder'),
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
                        +{amountText(amount)} {currency}
                      </ActionButton>
                    ))}
                  </div>
                </InfoField>
              </InfoRow>
            </InfoTable>
          </InfoSection>

          <InfoSection number={4} title={t('auction.sections.schedule')}>
            <InfoTable>
              <InfoRow>
                {dateTimeField(t('auction.fields.noticeStart'), 'pbancBgngDt')}
                {dateTimeField(t('auction.fields.applicationDeadline'), 'aplyEndDt')}
              </InfoRow>
              <InfoRow>
                {dateTimeField(t('auction.fields.auctionStart'), 'auctnBgngDt')}
                {dateTimeField(t('auction.fields.auctionEnd'), 'auctnEndDt')}
              </InfoRow>
            </InfoTable>
          </InfoSection>
        </ConfigProvider>

        <InfoSection number={5} title={t('auction.sections.additionalInformation')}>
          <InfoTable>
            <InfoRow>
              <InfoField label={t('auction.fields.thumbnail')} look="control">
                <AuctionFileField
                  kind="THUMBNAIL"
                  files={auction?.thumbnailFiles}
                  draft={files.thumbnail}
                  onChange={(thumbnail) => setFiles((prev) => ({ ...prev, thumbnail }))}
                />
              </InfoField>
            </InfoRow>
            <InfoRow>
              <InfoField label={t('auction.fields.rulesAndNotice')} look="control">
                <AuctionFileField
                  kind="DOCUMENT"
                  files={auction?.documentFiles}
                  draft={files.documents}
                  onChange={(documents) => setFiles((prev) => ({ ...prev, documents }))}
                />
              </InfoField>
            </InfoRow>
            <InfoRow>
              <InfoField
                label={t('auction.fields.details')}
                look="control"
                error={errors.infoRlsCn}
              >
                <div className={styles.details}>
                  <RichTextEditor
                    ariaLabel={t('auction.fields.details')}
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
        title={auctionStepTitles()[1]}
        open={blocks.isOpen(1)}
        disabled={!posting}
        onToggle={() => blocks.toggle(1)}
        blockRef={blocks.keepRef(1)}
      >
        <InfoSection number={1} title={t('auction.sections.preDisplayCheck')}>
          <InfoTable>
            <InfoRow>
              <InfoField label={t('auction.fields.portalPosting')} required>
                <AppCheckbox
                  checked={values.prtlPstgCnfmYn === 'Y'}
                  onChange={(e) => changeCheck('prtlPstgCnfmYn', e.target.checked)}
                >
                  {AUCTION_MESSAGES.postedOnPortal}
                </AppCheckbox>
              </InfoField>
            </InfoRow>
            <InfoRow>
              <InfoField
                label={t('auction.fields.auctionDocuments')}
                required
                error={errors.auctnDcmntCnfmYn}
              >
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
        <InfoSection number={2} title={t('auction.fields.display')}>
          <InfoTable>
            <InfoRow>
              <InfoField
                label={t('auction.fields.display')}
                required
                hint={checked ? undefined : AUCTION_MESSAGES.displayNotChecked}
              >
                <AppRadio.Group
                  value={values.expsrYn}
                  options={yesNoOptions().map((option) =>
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
          title={t('auction.titles.staffSearch')}
          onSelect={(staff) => {
            patch('picNm', { picNm: staff.empNm });
            setLookup(null);
          }}
          onClose={() => setLookup(null)}
        />
      )}
      {lookup === 'approver' && (
        <EmployeeSearchPopup
          source={AUCTION_APPROVER_SOURCE}
          onSelect={(staff) => {
            patch('noticeApproverEmpNo', {
              noticeApproverEmpNo: staff.empNo,
              noticeApproverNm: staff.empNm,
            });
            setLookup(null);
          }}
          onClose={() => setLookup(null)}
        />
      )}
      {lookup === 'collateral' && (
        <CollateralSearchPopup
          auctnNo={auction?.auctnNo}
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
