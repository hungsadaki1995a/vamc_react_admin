import AppCheckbox from '@/components/inputs/AppCheckbox';
import AppRadio from '@/components/inputs/AppRadio';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import type {
  BalanceTiming,
  BrokerageContract,
  ContractKind,
  DayType,
} from '@/api/trade/brokerage-contract-api';
import type { YesNo } from '@/api/trade/trade-api';
import { parseMoney } from '@/features/npl/npl-management/npl-utils';
import { Field, LimitedTextArea } from './ApplicationFields';
import { moneyText, typedMoneyText } from './application-display';
import { bc } from './brokerage-contract-display';
import {
  NOTE_MAX,
  balanceAmount,
  balanceTimingOf,
  hasAdvance,
  isBelowMinimum,
  rateText,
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
const days = (text: string) => text.replace(/\D/g, '').slice(0, 3);

/**
 * Fee section of Edit, step 1: "Brokerage Fee", or "Advisory Fee" of a consulting contract, whose amount is always
 * fixed and whose balance follows the report.
 */
export default function BrokerageFeeFields({
  kind,
  detail: d,
  value,
  errors,
  disabled,
  onChange,
}: {
  kind: ContractKind;
  detail: Pick<BrokerageContract, 'feeTerms' | 'crncCd'>;
  value: DraftForm;
  errors: DraftErrors;
  disabled: boolean;
  onChange: (next: DraftForm) => void;
}) {
  const currency = d.feeTerms?.crncCd || d.crncCd || 'VND';
  const minimum = d.feeTerms?.minFeeAmt;
  const set = (patch: Partial<DraftForm>) => onChange({ ...value, ...patch });
  const advance = hasAdvance(value);
  const timing = balanceTimingOf(value);
  const balance = balanceAmount(value);
  const consulting = kind === 'consulting';
  const single = bc(kind === 'purchase' ? 'schedule.single' : 'schedule.fullAmount');
  const afterWork = consulting ? 'RPT' : 'SALE';
  const afterWorkText = bc(consulting ? 'schedule.afterReport' : 'schedule.afterSale');

  const yesNo = (name: 'feeYn' | 'advance', label: string) => (
    <AppRadio.Group
      aria-label={label}
      disabled={disabled}
      value={value[name]}
      onChange={(e) => set({ [name]: e.target.value as YesNo })}
    >
      <AppRadio value="N">{bc('fee.no')}</AppRadio>
      <AppRadio value="Y">{bc('fee.yes')}</AppRadio>
    </AppRadio.Group>
  );

  const money = (
    label: string,
    typed: string,
    onType: (next: string) => void,
    className: string,
    invalid?: boolean,
  ) => (
    <TextInput
      className={className}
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
    <span className={styles.inline}>
      <TextInput
        className={styles.small}
        aria-label={`${label} ${bc('schedule.deadline')}`}
        inputMode="numeric"
        disabled={disabled}
        status={errors.days && !count ? 'error' : undefined}
        value={count}
        onChange={(e) => onCount(days(e.target.value))}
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
    </span>
  );

  const balanceTiming = value.notFixed ? (
    afterWorkText
  ) : (
    <AppSelect<BalanceTiming>
      // "After report completion" is longer than the other timings.
      className={consulting ? styles.timingSelect : styles.select}
      aria-label={bc('schedule.paymentTiming')}
      disabled={disabled}
      value={timing}
      options={[
        { value: afterWork, label: afterWorkText },
        { value: 'EXEC', label: bc('schedule.afterExecution') },
      ]}
      onChange={(balanceTiming) => set({ balanceTiming })}
    />
  );

  const balanceCell = value.notFixed ? (
    bc('schedule.atRegistration')
  ) : (
    <span className={styles.inline}>
      <TextInput
        className={styles.money}
        aria-label={advance ? bc('schedule.balance') : single}
        disabled
        value={balance == null ? '' : typedMoneyText(String(balance), currency)}
      />
      <span>{currency}</span>
    </span>
  );

  return (
    <section>
      <h4>{bc(consulting ? 'advisoryFee' : 'brokerageFee')}</h4>
      <div className={form.table}>
        <div className={form.row}>
          <Field label={bc('fee.label')} required>
            {yesNo('feeYn', bc('fee.label'))}
          </Field>
        </div>

        {value.feeYn === 'N' ? (
          <div className={form.row}>
            <Field label={bc('fee.reason')}>
              <TextInput
                className={styles.reason}
                aria-label={bc('fee.reason')}
                maxLength={1000}
                disabled={disabled}
                placeholder={bc(`${consulting ? 'sale' : kind}.reasonPlaceholder`)}
                value={value.exemptReason}
                onChange={(e) => set({ exemptReason: e.target.value })}
              />
            </Field>
          </div>
        ) : (
          <>
            <div className={form.row}>
              <Field label={bc('fee.amount')} error={errors.amount ?? errors.rate}>
                <span className={styles.inline}>
                  {!consulting && (
                    <AppCheckbox
                      disabled={disabled}
                      checked={value.notFixed}
                      onChange={(e) => set({ notFixed: e.target.checked })}
                    >
                      {bc('fee.notFixed')}
                    </AppCheckbox>
                  )}
                  {value.notFixed ? (
                    <>
                      <span>{bc('fee.ofFinalPriceLabel')}</span>
                      <TextInput
                        className={styles.small}
                        aria-label={bc('fee.ofFinalPriceLabel')}
                        inputMode="decimal"
                        disabled={disabled}
                        status={errors.rate ? 'error' : undefined}
                        value={value.rate}
                        onChange={(e) => set({ rate: percent(e.target.value) })}
                      />
                      <span>%</span>
                    </>
                  ) : (
                    <>
                      {money(
                        bc('fee.amount'),
                        value.amount,
                        (amount) => onChange(withFeeAmount(value, amount)),
                        styles.wideMoney,
                        !!errors.amount,
                      )}
                      <span>{currency}</span>
                      <AppRadio.Group
                        aria-label={bc('fee.vat')}
                        disabled={disabled}
                        value={value.vatIncluded}
                        onChange={(e) => set({ vatIncluded: e.target.value as YesNo })}
                      >
                        <AppRadio value="Y">{bc('fee.vatIncluded')}</AppRadio>
                        <AppRadio value="N">{bc('fee.vatExcluded')}</AppRadio>
                      </AppRadio.Group>
                      {(kind === 'purchase' ||
                        (kind === 'sale' && d.feeTerms?.estimatedFee != null)) && (
                        <span className={styles.faint}>
                          {bc('fee.estimated', {
                            amount: moneyText(d.feeTerms?.estimatedFee, currency),
                          })}
                        </span>
                      )}
                    </>
                  )}
                </span>
                {isBelowMinimum(value, minimum) && (
                  <span className={styles.warning}>
                    {kind === 'consulting'
                      ? bc('fee.belowMinimum', { amount: moneyText(minimum, currency) })
                      : bc('fee.belowMinimumCheck')}
                  </span>
                )}
              </Field>
            </div>

            {timing !== 'EXEC' && (
              <div className={form.row}>
                <Field label={bc('schedule.advance')}>
                  {yesNo('advance', bc('schedule.advance'))}
                </Field>
              </div>
            )}

            <div className={form.row}>
              <Field label={bc('paymentSchedule')} error={errors.advance ?? errors.days}>
                <div className={styles.schedule}>
                  <table>
                    <thead>
                      <tr>
                        <th>{bc('schedule.type')}</th>
                        <th>{bc('schedule.amount')}</th>
                        <th>{bc('schedule.paymentTiming')}</th>
                        <th>{bc('schedule.deadline')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {advance && (
                        <tr>
                          <td>{bc('schedule.advance')}</td>
                          <td>
                            <span className={styles.inline}>
                              {money(
                                bc('schedule.advance'),
                                value.advanceAmount,
                                (amount) => onChange(withAdvanceAmount(value, amount)),
                                styles.money,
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
                                    onChange={(e) =>
                                      onChange(withAdvanceRate(value, percent(e.target.value)))
                                    }
                                  />
                                  <span>%</span>
                                </>
                              )}
                            </span>
                          </td>
                          <td>{bc('schedule.afterExecution')}</td>
                          <td>
                            {deadline(
                              bc('schedule.advance'),
                              value.advanceDays,
                              value.advanceDayType,
                              (advanceDays) => set({ advanceDays }),
                              (advanceDayType) => set({ advanceDayType }),
                            )}
                          </td>
                        </tr>
                      )}
                      <tr>
                        <td>{advance ? bc('schedule.balance') : single}</td>
                        <td>{balanceCell}</td>
                        <td>{balanceTiming}</td>
                        <td>
                          {deadline(
                            advance ? bc('schedule.balance') : single,
                            value.balanceDays,
                            value.balanceDayType,
                            (balanceDays) => set({ balanceDays }),
                            (balanceDayType) => set({ balanceDayType }),
                          )}
                        </td>
                      </tr>
                    </tbody>
                    {advance && (
                      <tfoot>
                        <tr>
                          <td>{bc('schedule.total')}</td>
                          <td colSpan={3}>
                            {value.notFixed
                              ? rateText(value.rate)
                              : moneyText(
                                  value.amount === '' ? null : Number(value.amount),
                                  currency,
                                )}
                          </td>
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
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
          </>
        )}
      </div>
    </section>
  );
}
