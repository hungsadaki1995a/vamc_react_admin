import { useState } from 'react';
import type { Dayjs } from 'dayjs';
import ActionButton from '@/components/common/actions/ActionButton';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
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
import { SYS_DATETIME_FORMAT, SYS_DATE_FORMAT } from '@/config/sys-constants';
import { SYS_MESSAGES } from '@/config/sys-messages';
import { NplSearchPopup } from '@/features/trade/_shared/TradeLookupPopups';
import { useFieldErrors } from '@/hooks/use-field-errors';
import { useNotify } from '@/hooks/use-notify';
import { useAuthStore } from '@/stores/auth-store';
import { AUCTION_ERRORS } from '@/api/auction/auction-api';
import type { AuctionItem } from '@/api/auction/auction-api';
import { errorMessage, formatAmount } from '@/utils/system-utils';
import {
  AUCTION_BID_TYPE_OPTIONS,
  AUCTION_TYPE_OPTIONS,
  NOTICE_TYPE_OPTIONS,
  YES_NO_OPTIONS,
  depositAmountOf,
} from '../_shared/auction-constants';
import { AUCTION_MESSAGES } from '../_shared/auction-messages';
import {
  AUCTION_FORM_LIMITS,
  BID_INCREMENT_PRESETS,
  emptyAuctionForm,
  toAuctionForm,
  toAuctionRequest,
  toRenoticeForm,
  validateAuctionForm,
} from './auction-form';
import type { AuctionFormField, AuctionFormState } from './auction-form';
import AuctionSummaryCard from './AuctionSummaryCard';
import RenoticeSearchPopup from './RenoticeSearchPopup';
import { useAuction, useAuctionCollaterals, useLoadAuction, useSaveAuction } from './use-auctions';
import styles from '../_shared/auction.module.scss';

// Auction Register / Edit popup (VPA060501P01). Only the fields the backend stores are shown: the design's
// attachments and Notice Posting block have no API yet.

const NPL_CODE = /^KN\d{8}$/;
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
  const me = useAuthStore((s) => s.user);
  const { errors, setError, clearError, clearAll, applyApiError } =
    useFieldErrors<AuctionFormField>();
  const saveAuction = useSaveAuction();
  const [values, setValues] = useState<AuctionFormState>(() =>
    auction ? toAuctionForm(auction) : emptyAuctionForm(me?.usrNm ?? ''),
  );
  const loadAuction = useLoadAuction();
  const [lookup, setLookup] = useState<'npl' | 'renotice' | null>(null);

  const nplCode = NPL_CODE.test(values.bndCd) ? values.bndCd : null;
  const { data: collaterals = [], isFetching: collateralsLoading } = useAuctionCollaterals(nplCode);
  const collateralOptions = collaterals.map((c) => ({
    value: c.cltrAstCd,
    label: [c.cltrAstCd, c.cltrAstNm, c.cltrAstEngNm].filter(Boolean).join(' · '),
  }));
  // Keeps the saved collateral selectable while the lookup loads.
  if (values.cltrAstCd && !collateralOptions.some((o) => o.value === values.cltrAstCd)) {
    collateralOptions.push({
      value: values.cltrAstCd,
      label: [values.cltrAstCd, auction?.cltrAstNm].filter(Boolean).join(' · '),
    });
  }

  const editable = !auction || auction.editable !== false;
  const depositAmount = depositAmountOf(values.lowstBidPrc, values.granteAmtRt);
  const currency = values.crncCd.trim() || 'VND';
  /** The server accepts a re-notice only for the same NPL and collateral. */
  const targetLocked = values.renotice && values.prntAuctnNo !== '';

  const patch = (field: AuctionFormField, next: Partial<AuctionFormState>) => {
    clearError(field);
    setValues((prev) => ({ ...prev, ...next }));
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

  const handleSubmit = async () => {
    const invalid = validateAuctionForm(values);
    clearAll();
    const fields = Object.keys(invalid) as AuctionFormField[];
    if (fields.length > 0) {
      fields.forEach((field) => setError(field, invalid[field] as string));
      return;
    }
    try {
      const response = await saveAuction.mutateAsync({
        auctnNo: auction?.auctnNo ?? null,
        request: toAuctionRequest(values),
      });
      toast.success(auction ? SYS_MESSAGES.updated : SYS_MESSAGES.registered);
      onSaved(response.data?.auctnNo ?? auction?.auctnNo ?? '');
    } catch (error) {
      const message = errorMessage(error);
      const handled = applyApiError(error, {
        [AUCTION_ERRORS.unknownNpl]: ['bndCd', message],
        [AUCTION_ERRORS.nplHasOpenAuction]: ['bndCd', message],
        [AUCTION_ERRORS.renoticeNotAllowed]: ['prntAuctnNo', message],
        [AUCTION_ERRORS.collateralNotLinked]: ['cltrAstCd', message],
      });
      if (!handled) toast.error(message);
    }
  };

  const dateTimeField = (field: 'aplyEndDt' | 'auctnBgngDt' | 'auctnEndDt') => (
    <AppDatePicker
      className={styles.fill}
      showTime={TIME_PICKER}
      format={SYS_DATETIME_FORMAT}
      value={values[field]}
      status={errors[field] ? 'error' : undefined}
      onChange={(date: Dayjs | null) => patch(field, { [field]: date })}
    />
  );
  const dateField = (field: 'pbancBgngDate' | 'pbancEndDate') => (
    <AppDatePicker
      className={styles.fill}
      format={SYS_DATE_FORMAT}
      value={values[field]}
      status={errors[field] ? 'error' : undefined}
      onChange={(date: Dayjs | null) => patch(field, { [field]: date })}
    />
  );
  const amountField = (field: 'apprc' | 'lowstBidPrc' | 'lowstBidUntprc' | 'ptcpFeeAmt') => (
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
      submitting={saveAuction.isPending}
    >
      {!editable && (
        <div className={styles.warning}>
          This auction can no longer be edited (approval in progress or already posted).
        </div>
      )}

      <AuctionSummaryCard auction={auction} />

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
                disabled={!values.renotice}
                placeholder={values.renotice ? 'Search the previous auction' : '-'}
                value={values.prntAuctnNo}
                status={errors.prntAuctnNo ? 'error' : undefined}
              />
              <ActionButton
                action="search"
                intent="quaternary"
                appearance="outlined"
                disabled={!values.renotice}
                onClick={() => setLookup('renotice')}
              >
                Search
              </ActionButton>
            </div>
          </SysField>
          <SysField label="Auction Method" required error={errors.auctnType}>
            <AppSelect
              className={styles.fill}
              value={values.auctnType || undefined}
              options={AUCTION_TYPE_OPTIONS}
              status={errors.auctnType ? 'error' : undefined}
              onChange={(v) =>
                patch('auctnType', { auctnType: (v ?? '') as AuctionFormState['auctnType'] })
              }
            />
          </SysField>
          <SysField label="Bid Type">
            <AppRadio.Group
              value={values.auctnBidType}
              options={AUCTION_BID_TYPE_OPTIONS}
              onChange={(e) =>
                patch('auctnBidType', {
                  auctnBidType: e.target.value as AuctionFormState['auctnBidType'],
                })
              }
            />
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
          <SysField label="Auction Staff in Charge" error={errors.picNm}>
            <TextInput
              value={values.picNm}
              maxLength={AUCTION_FORM_LIMITS.picNm}
              status={errors.picNm ? 'error' : undefined}
              onChange={(e) => patch('picNm', { picNm: e.target.value })}
            />
          </SysField>
          <SysField label="NPL" required error={errors.bndCd}>
            <div className={styles.inline}>
              <TextInput
                className={styles.inlineGrow}
                readOnly
                placeholder="Search an NPL"
                value={[values.bndCd, values.bndNm].filter(Boolean).join(' · ')}
                status={errors.bndCd ? 'error' : undefined}
              />
              <ActionButton
                action="search"
                intent="quaternary"
                appearance="outlined"
                disabled={targetLocked}
                onClick={() => setLookup('npl')}
              >
                Search
              </ActionButton>
            </div>
          </SysField>
          <SysField
            label="Collateral"
            span="full"
            error={errors.cltrAstCd}
            hint={
              targetLocked
                ? 'A re-notice keeps the NPL and the collateral of the previous auction.'
                : nplCode
                  ? undefined
                  : 'Select the NPL first: only its collaterals can be registered.'
            }
          >
            <AppSelect
              className={styles.fill}
              allowClear
              placeholder="Register a collateral"
              disabled={!nplCode || targetLocked}
              loading={collateralsLoading}
              value={values.cltrAstCd || undefined}
              options={collateralOptions}
              status={errors.cltrAstCd ? 'error' : undefined}
              onChange={(v) => patch('cltrAstCd', { cltrAstCd: v ? String(v) : '' })}
            />
          </SysField>
        </SysFieldGrid>
      </SysFormSection>

      <SysFormSection title="Amount, Bid Conditions">
        <SysFieldGrid columns={2} labelWidth={150}>
          <SysField label="Starting Price" required error={errors.lowstBidPrc ?? errors.crncCd}>
            <div className={styles.inline}>
              {amountField('lowstBidPrc')}
              <TextInput
                className={styles.currencyInput}
                aria-label="Currency"
                maxLength={3}
                value={values.crncCd}
                status={errors.crncCd ? 'error' : undefined}
                onChange={(e) => patch('crncCd', { crncCd: e.target.value.toUpperCase() })}
              />
            </div>
          </SysField>
          <SysField label="Appraised Value" error={errors.apprc}>
            <div className={styles.inline}>
              {amountField('apprc')}
              <span className={styles.unit}>{currency}</span>
            </div>
          </SysField>
          <SysField label="Deposit Rate (%)" error={errors.granteAmtRt}>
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
            span="full"
            error={errors.ptcpFeeAmt}
            hint="Empty or 0 = no participation fee"
          >
            <div className={styles.inline}>
              {amountField('ptcpFeeAmt')}
              <span className={styles.unit}>{currency}</span>
            </div>
          </SysField>
          <SysField label="Bid Increment" span="full" error={errors.lowstBidUntprc}>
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
          <SysField label="Notice Start" error={errors.pbancBgngDate}>
            {dateField('pbancBgngDate')}
          </SysField>
          <SysField label="Notice End" error={errors.pbancEndDate}>
            {dateField('pbancEndDate')}
          </SysField>
          <SysField label="Application Deadline" span="full" error={errors.aplyEndDt}>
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

      <SysFormSection title="Additional Information">
        <SysFieldGrid columns={2} labelWidth={150}>
          <SysField label="Display">
            <AppRadio.Group
              value={values.expsrYn}
              options={YES_NO_OPTIONS}
              onChange={(e) => patch('expsrYn', { expsrYn: e.target.value as 'Y' | 'N' })}
            />
          </SysField>
          <SysField label="Main Page Posting">
            <AppRadio.Group
              value={values.mainPstgYn}
              options={YES_NO_OPTIONS}
              onChange={(e) => patch('mainPstgYn', { mainPstgYn: e.target.value as 'Y' | 'N' })}
            />
          </SysField>
          <SysField label="Information URL" span="full" error={errors.infoRlsUrlAddr}>
            <TextInput
              placeholder="https://"
              value={values.infoRlsUrlAddr}
              maxLength={AUCTION_FORM_LIMITS.infoRlsUrlAddr}
              status={errors.infoRlsUrlAddr ? 'error' : undefined}
              onChange={(e) => patch('infoRlsUrlAddr', { infoRlsUrlAddr: e.target.value })}
            />
          </SysField>
          <SysField label="Details" span="full" error={errors.infoRlsCn}>
            <TextArea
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

      {lookup === 'renotice' && (
        <RenoticeSearchPopup
          loading={loadAuction.isPending}
          onClose={() => setLookup(null)}
          onSelect={(previous) => void selectPrevious(previous)}
        />
      )}
      {lookup === 'npl' && (
        <NplSearchPopup
          mode="npl"
          onClose={() => setLookup(null)}
          onSelect={(target) => {
            if (target.type !== 'npl') return;
            const [, ...nameParts] = target.label.split(' · ');
            // Collaterals belong to one NPL: a new NPL clears the chosen collateral.
            clearError('cltrAstCd');
            patch('bndCd', {
              bndCd: target.bndCd,
              bndNm: nameParts.join(' · '),
              cltrAstCd: target.bndCd === values.bndCd ? values.cltrAstCd : '',
            });
            setLookup(null);
          }}
        />
      )}
    </SysFormModal>
  );
}
