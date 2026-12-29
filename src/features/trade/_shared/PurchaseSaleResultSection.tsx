import dayjs from 'dayjs';
import ActionButton from '@/components/common/actions/ActionButton';
import AppDatePicker from '@/components/inputs/AppDatePicker';
import TextInput from '@/components/inputs/TextInput';
import type { BrokerageContract } from '@/api/trade/brokerage-contract-api';
import { parseMoney } from '@/features/npl/npl-management/npl-utils';
import { Field } from './ApplicationFields';
import { moneyText, typedMoneyText } from './application-display';
import { ContractFile, SubTitle } from './BrokerageContractParts';
import { bc } from './brokerage-contract-display';
import { anyDate } from './sale-contract-display';
import { SaleContractFileField } from './SaleContractParts';
import type { SaleResultFormState } from './use-sale-edit';
import form from './application-form.module.scss';
import styles from './brokerage-contract.module.scss';

interface Props {
  number: number;
  detail: BrokerageContract;
  resultForm: SaleResultFormState;
  /** Sale Completed: the values can only be corrected, and are no longer marked required. */
  registered: boolean;
  editable: boolean;
  canRegister: boolean;
  registering: boolean;
  onRegister: () => void;
  onPreview: (url: string) => void;
  onDownload: (url: string, name: string) => void;
}

/**
 * Sale Result of a purchase contract: final price, sale contract date, handover date and the optional sale contract
 * (design 5029:170718 / 5029:171008).
 */
export default function PurchaseSaleResultSection({
  number,
  detail: d,
  resultForm,
  registered,
  editable,
  canRegister,
  registering,
  onRegister,
  onPreview,
  onDownload,
}: Props) {
  const { values, errors, change } = resultForm;
  const currency = d.crncCd || 'VND';
  const required = editable && !registered;

  const dateField = (
    name: 'date' | 'handover',
    label: string,
    disabledDate: (value: dayjs.Dayjs) => boolean,
  ) => (
    <Field label={label} required={required} error={errors[name]}>
      {editable ? (
        <AppDatePicker
          className={styles.date}
          aria-label={label}
          format="DD-MM-YYYY"
          placeholder="DD-MM-YYYY"
          status={errors[name] ? 'error' : undefined}
          value={values[name] ? dayjs(values[name]) : null}
          disabledDate={disabledDate}
          onChange={(value) => change({ [name]: value ? value.format('YYYY-MM-DD') : '' })}
        />
      ) : (
        anyDate(values[name])
      )}
    </Field>
  );

  return (
    <section>
      <SubTitle number={number} title={bc('saleResult.title')}>
        {canRegister && (
          <ActionButton
            intent="secondary"
            appearance="outlined"
            loading={registering}
            onClick={onRegister}
          >
            {bc('actions.REGISTER_SALE_RESULT')}
          </ActionButton>
        )}
      </SubTitle>
      <div className={form.table}>
        <div className={form.row}>
          <Field label={bc('finalPrice')} required={required} error={errors.price}>
            {editable ? (
              <TextInput
                aria-label={bc('finalPrice')}
                inputMode="numeric"
                placeholder="-"
                suffix={currency}
                status={errors.price ? 'error' : undefined}
                value={typedMoneyText(values.price, currency)}
                onChange={(e) =>
                  change({ price: parseMoney(e.target.value, currency).slice(0, 18) })
                }
              />
            ) : (
              moneyText(d.saleResult?.rltrPrc, d.crncCd)
            )}
          </Field>
          {dateField('date', bc('saleResult.contractDate'), (value) =>
            value.isAfter(dayjs(), 'day'),
          )}
        </div>
        <div className={form.row}>
          {dateField(
            'handover',
            bc('saleResult.deliveryDate'),
            (value) => !!values.date && value.isBefore(dayjs(values.date), 'day'),
          )}
        </div>
        <div className={form.row}>
          {editable ? (
            <SaleContractFileField
              detail={d}
              resultForm={resultForm}
              editable
              inputLike
              onPreview={onPreview}
            />
          ) : (
            <Field label={bc('saleResult.file')}>
              <ContractFile
                file={d.saleResult?.tradeContractFile}
                onPreview={onPreview}
                onDownload={onDownload}
              />
            </Field>
          )}
        </div>
      </div>
    </section>
  );
}
