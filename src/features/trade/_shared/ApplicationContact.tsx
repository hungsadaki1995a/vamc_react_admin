import { useTranslation } from 'react-i18next';
import type { TradeApplicationDetail } from '@/api/trade/trade-api';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import { useActiveDistricts, useActiveProvinces } from '@/features/member/member-list/use-members';
import { Field } from './ApplicationFields';
import { consulting } from './application-display';
import type { Contact } from './application-contact';
import form from './application-form.module.scss';
import styles from './application-parts.module.scss';

/**
 * Phone Number and Address of a stored application: two rows to edit for an offline one (`onChange`), else
 * one row of text.
 */
export default function ApplicationContact({
  detail,
  changes = {},
  onChange,
}: {
  detail: TradeApplicationDetail;
  changes?: Contact;
  onChange?: (value: Contact) => void;
}) {
  const { t } = useTranslation();
  const { telCtrCd, telNo, mctpvCd, distCd, adrDtl } = { ...detail, ...changes };
  const { data: provinces = [] } = useActiveProvinces(!!mctpvCd || !!onChange);
  const { data: districts = [] } = useActiveDistricts(mctpvCd);
  const phoneLabel = t('trade.saleApplication.detail.details.phone');
  const addressLabel = t('trade.saleApplication.detail.details.address');

  if (!onChange) {
    const province = provinces.find((p) => p.mctpvCd === mctpvCd)?.mctpvNm;
    const district = districts.find((p) => p.distCd === distCd)?.distNm;
    return (
      <div className={form.row}>
        <Field label={phoneLabel}>
          {[telCtrCd && '+' + telCtrCd.replace(/^\+/, ''), telNo].filter(Boolean).join(' ') || '-'}
        </Field>
        <Field label={addressLabel}>
          {[adrDtl, district, province].filter(Boolean).join(', ') || '-'}
        </Field>
      </div>
    );
  }

  const update = (value: Contact) => {
    const next = { ...changes, ...value };
    for (const key of Object.keys(next) as (keyof Contact)[])
      if (next[key] === detail[key]) delete next[key];
    onChange(next);
  };

  return (
    <>
      <div className={form.row}>
        <Field label={phoneLabel}>
          <div className={styles.phone}>
            <TextInput
              aria-label={consulting('form.countryCode')}
              maxLength={6}
              value={telCtrCd ?? ''}
              onChange={(e) => update({ telCtrCd: e.target.value })}
            />
            <TextInput
              aria-label={phoneLabel}
              inputMode="numeric"
              maxLength={15}
              value={telNo ?? ''}
              onChange={(e) => update({ telNo: e.target.value })}
            />
          </div>
        </Field>
      </div>
      <div className={form.row}>
        <Field label={addressLabel}>
          <div className={form.address}>
            <AppSelect
              aria-label={consulting('form.province')}
              placeholder={consulting('form.province')}
              showSearch
              optionFilterProp="label"
              value={mctpvCd || undefined}
              options={provinces.map((p) => ({ label: p.mctpvNm, value: p.mctpvCd }))}
              onChange={(value) => {
                if (value !== mctpvCd) update({ mctpvCd: value, distCd: '' });
              }}
            />
            <AppSelect
              aria-label={consulting('form.district')}
              placeholder={consulting('form.district')}
              showSearch
              optionFilterProp="label"
              value={distCd || undefined}
              disabled={!mctpvCd}
              options={districts.map((p) => ({ label: p.distNm, value: p.distCd }))}
              onChange={(value) => update({ distCd: value })}
            />
            <TextInput
              aria-label={consulting('form.detailedAddress')}
              placeholder={consulting('form.detailedAddress')}
              maxLength={500}
              value={adrDtl ?? ''}
              onChange={(e) => update({ adrDtl: e.target.value })}
            />
          </div>
        </Field>
      </div>
    </>
  );
}
