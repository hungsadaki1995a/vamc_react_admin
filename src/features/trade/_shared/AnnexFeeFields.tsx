import AppRadio from '@/components/inputs/AppRadio';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import type { BalanceTiming, BrokerageContract, DayType } from '@/api/trade/brokerage-contract-api';
import type { YesNo } from '@/api/trade/trade-api';
import { parseMoney } from '@/features/npl/npl-management/npl-utils';
import { Field, LimitedTextArea } from './ApplicationFields';
import { moneyText, typedMoneyText } from './application-display';
import { bc } from './brokerage-contract-display';
import {
  NOTE_MAX,
  balanceAmount,
  balanceTimingOf,
  feeSchedule,
  feeText,
  hasAdvance,
  isBelowMinimum,
  toDraftRequest,
  withAdvanceAmount,
  withAdvanceRate,
  withFeeAmount,
} from './brokerage-contract-form';
import type { DraftErrors, DraftForm } from './brokerage-contract-form';
import form from './application-form.module.scss';
import styles from './brokerage-contract.module.scss';

/** A percentage with up to two decimals, at most 100. */
const percent = (text: string) => {
  const [whole, ...decimals] = text.replace(/[^\d.]/g, '').split('.');
  const value = decimals.length ? `${whole}.${decimals.join('').slice(0, 2)}` : whole;
  return Number(value) > 100 ? '100' : value;
};

/** "Fee Terms" of an extension annex: the method (amount or rate) is the one of the original contract. */
export default function AnnexFeeFields({
  annex,
  value,
  errors,
  disabled,
  onChange,
}: {
  annex: BrokerageContract;
  value: DraftForm;
  errors: DraftErrors;
  disabled: boolean;
  onChange: (next: DraftForm) => void;
}) {
  const currency = annex.feeTerms?.crncCd || annex.crncCd || 'VND';
  const minimum = annex.feeTerms?.minFeeAmt;
  const set = (patch: Partial<DraftForm>) => onChange({ ...value, ...patch });
  const advance = hasAdvance(value);
  const timing = balanceTimingOf(value);
  const balance = balanceAmount(value);
  const terms = value.feeYn === 'Y' ? { ...toDraftRequest(value, annex), crncCd: currency } : null;
  const schedule = feeSchedule(terms, 'EXEC', 'schedule.ofAnnexExecution');

  const yesNo = (label: string, chosen: YesNo, onPick: (next: YesNo) => void) => (
    <AppRadio.Group
      aria-label={label}
      disabled={disabled}
      value={chosen}
      onChange={(e) => onPick(e.target.value as YesNo)}
    >
      <AppRadio value="N">{bc('fee.no')}</AppRadio>
      <AppRadio value="Y">{bc('fee.yes')}</AppRadio>
    </AppRadio.Group>
  );

  const money = (label: string, typed: string, onType: (next: string) => void, invalid = false) => (
    <TextInput
      className={styles.money}
      aria-label={label}
      inputMode="numeric"
      disabled={disabled}
      status={invalid ? 'error' : undefined}
      value={typedMoneyText(typed, currency)}
      onChange={(e) => onType(parseMoney(e.target.value, currency).slice(0, 18))}
    />
  );

  const deadline = (
    label: string,
    count: string,
    type: DayType,
    onCount: (next: string) => void,
    onType: (next: DayType) => void,
  ) => (
    <>
      <TextInput
        className={styles.small}
        aria-label={`${label} ${bc('schedule.deadline')}`}
        inputMode="numeric"
        disabled={disabled}
        status={errors.days && !count ? 'error' : undefined}
        value={count}
        onChange={(e) => onCount(e.target.value.replace(/\D/g, '').slice(0, 3))}
      />
      <span>{bc('schedule.days')}</span>
      <AppSelect<DayType>
        className={styles.select}
        aria-label={`${label} ${bc('schedule.days')}`}
        disabled={disabled}
        value={type}
        options={[
          { value: 'BIZ', label: bc('schedule.businessDays') },
          { value: 'CAL', label: bc('schedule.calendarDays') },
        ]}
        onChange={onType}
      />
    </>
  );

  return (
    <div className={form.table}>
      <div className={form.row}>
        <Field label={bc('fee.label')}>
          {yesNo(bc('fee.label'), value.feeYn, (feeYn) => set({ feeYn }))}
        </Field>
      </div>

      {value.feeYn === 'N' ? (
        <>
          <div className={form.row}>
            <Field label={bc('fee.reason')}>
              <TextInput
                className={styles.reason}
                aria-label={bc('fee.reason')}
                maxLength={1000}
                disabled={disabled}
                placeholder={bc('sale.reasonPlaceholder')}
                value={value.exemptReason}
                onChange={(e) => set({ exemptReason: e.target.value })}
              />
            </Field>
          </div>
          <div className={form.row}>
            <Field label={bc('annex.feeSummary')}>{bc('annex.noFeeSummary')}</Field>
          </div>
        </>
      ) : (
        <>
          <div className={form.row}>
            <Field label={bc('fee.amount')} error={errors.amount ?? errors.rate}>
              <span className={styles.inline}>
                {value.notFixed ? (
                  <>
                    <TextInput
                      className={styles.small}
                      aria-label={bc('fee.ofFinalPriceLabel')}
                      inputMode="decimal"
                      disabled={disabled}
                      status={errors.rate ? 'error' : undefined}
                      value={value.rate}
                      onChange={(e) => set({ rate: percent(e.target.value) })}
                    />
                    <span>% {bc('fee.ofFinalPriceLabel')}</span>
                  </>
                ) : (
                  <>
                    {money(
                      bc('fee.amount'),
                      value.amount,
                      (amount) => onChange(withFeeAmount(value, amount)),
                      !!errors.amount,
                    )}
                    <span>{currency}</span>
                  </>
                )}
                <AppRadio.Group
                  aria-label={bc('fee.vat')}
                  disabled={disabled}
                  value={value.vatIncluded}
                  onChange={(e) => set({ vatIncluded: e.target.value as YesNo })}
                >
                  <AppRadio value="Y">{bc('fee.vatIncluded')}</AppRadio>
                  <AppRadio value="N">{bc('fee.vatExcluded')}</AppRadio>
                </AppRadio.Group>
              </span>
              {isBelowMinimum(value, minimum) && (
                <span className={styles.warning}>{bc('fee.belowMinimumCheck')}</span>
              )}
            </Field>
          </div>

          <div className={form.row}>
            <Field label={bc('schedule.advance')}>
              {yesNo(bc('schedule.advance'), advance ? 'Y' : 'N', (next) =>
                // With an advance the balance is due after the sale contract.
                set(next === 'Y' ? { advance: next, balanceTiming: 'SALE' } : { advance: next }),
              )}
            </Field>
          </div>

          {advance && (
            <div className={form.row}>
              <Field label={bc('schedule.advance')} error={errors.advance}>
                <span className={styles.inline}>
                  {money(
                    `${bc('schedule.advance')} ${bc('schedule.amount')}`,
                    value.advanceAmount,
                    (amount) => onChange(withAdvanceAmount(value, amount)),
                    !!errors.advance,
                  )}
                  <span>{currency}</span>
                  {!value.notFixed && (
                    <>
                      <span>{bc('schedule.or')}</span>
                      <TextInput
                        className={styles.small}
                        aria-label={bc('schedule.advanceRate')}
                        inputMode="decimal"
                        disabled={disabled}
                        value={value.advanceRate}
                        onChange={(e) => onChange(withAdvanceRate(value, percent(e.target.value)))}
                      />
                      <span>%</span>
                    </>
                  )}
                  <span>{bc('annex.afterExecution')}</span>
                  {deadline(
                    bc('schedule.advance'),
                    value.advanceDays,
                    value.advanceDayType,
                    (advanceDays) => set({ advanceDays }),
                    (advanceDayType) => set({ advanceDayType }),
                  )}
                </span>
              </Field>
            </div>
          )}

          <div className={form.row}>
            <Field label={bc('annex.paymentAmount')}>
              {value.notFixed ? (
                bc('schedule.atRegistration')
              ) : (
                <span className={styles.inline}>
                  <TextInput
                    className={styles.money}
                    aria-label={bc('annex.paymentAmount')}
                    disabled
                    value={balance == null ? '' : typedMoneyText(String(balance), currency)}
                  />
                  <span>{currency}</span>
                </span>
              )}
            </Field>
          </div>

          <div className={form.row}>
            <Field label={bc('annex.timingDeadline')} error={errors.days}>
              <span className={styles.inline}>
                {value.notFixed ? (
                  <span>{bc('schedule.afterSale')}</span>
                ) : (
                  <AppSelect<BalanceTiming>
                    className={styles.timingSelect}
                    aria-label={bc('schedule.paymentTiming')}
                    disabled={disabled}
                    value={timing}
                    options={[
                      { value: 'EXEC', label: bc('annex.afterExecution') },
                      { value: 'SALE', label: bc('schedule.afterSale') },
                    ]}
                    onChange={(balanceTiming) =>
                      set(
                        balanceTiming === 'EXEC'
                          ? { balanceTiming, advance: 'N' }
                          : { balanceTiming },
                      )
                    }
                  />
                )}
                {deadline(
                  bc('annex.paymentAmount'),
                  value.balanceDays,
                  value.balanceDayType,
                  (balanceDays) => set({ balanceDays }),
                  (balanceDayType) => set({ balanceDayType }),
                )}
              </span>
            </Field>
          </div>

          <div className={form.row}>
            <Field label={bc('paymentNote')}>
              <LimitedTextArea
                label={bc('paymentNote')}
                value={value.note}
                max={NOTE_MAX}
                rows={3}
                placeholder={bc('notePlaceholder')}
                disabled={disabled}
                onChange={(note) => set({ note })}
              />
            </Field>
          </div>

          <div className={form.row}>
            <Field label={bc('annex.feeSummary')}>
              <div>{bc('annex.totalFee', { amount: feeText(terms) })}</div>
              {schedule.rows.map((row) => (
                <div key={row.key}>
                  {row.type}: {row.timing}
                  {schedule.rows.length > 1 && ` (${row.amount})`}
                </div>
              ))}
              {schedule.total && (
                <div className={styles.feeNote}>
                  {bc('schedule.total')} {moneyText(terms?.feeAmt, currency)}
                </div>
              )}
            </Field>
          </div>
        </>
      )}
    </div>
  );
}
