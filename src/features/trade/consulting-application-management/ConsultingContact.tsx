import type { TradeApplicationDetail } from '@/api/trade/trade-api';
import { useActiveProvinces, useActiveDistricts } from '@/features/member/member-list/use-members';
import TextInput from '@/components/inputs/TextInput';
import AppSelect from '@/components/inputs/AppSelect';
import { Field } from './ConsultingFields';
import s from './register.module.scss';

import type { Contact } from './contact';
interface Props {
  detail: TradeApplicationDetail;
  changes: Contact;
  onChange?: (v: Contact) => void;
}
export default function ConsultingContact({ detail, changes, onChange }: Props) {
  const { telCtrCd, telNo, mctpvCd, distCd, adrDtl } = { ...detail, ...changes };
  const { data: provinces = [] } = useActiveProvinces(!!mctpvCd || !!onChange);
  const { data: districts = [] } = useActiveDistricts(mctpvCd);
  const province = provinces.find((p) => p.mctpvCd === mctpvCd)?.mctpvNm;
  const district = districts.find((p) => p.distCd === distCd)?.distNm;
  if (!onChange)
    return (
      <>
        <Field label="Phone Number">
          {[telCtrCd && '+' + telCtrCd.replace(/^\+/, ''), telNo].filter(Boolean).join(' ') || '-'}
        </Field>
        <Field label="Address">
          {[adrDtl, district, province].filter(Boolean).join(', ') || '-'}
        </Field>
      </>
    );
  const update = (value: Contact) => {
    const next = { ...changes, ...value };
    for (const key of Object.keys(next) as (keyof Contact)[])
      if (next[key] === detail[key]) delete next[key];
    onChange(next);
  };
  return (
    <>
      <Field label="Phone Number">
        <div className={s.phone}>
          <TextInput
            aria-label="Country code"
            maxLength={6}
            value={telCtrCd ?? ''}
            onChange={(ev) => update({ telCtrCd: ev.target.value })}
          />
          <TextInput
            aria-label="Phone number"
            inputMode="numeric"
            maxLength={15}
            value={telNo ?? ''}
            onChange={(ev) => update({ telNo: ev.target.value })}
          />
        </div>
      </Field>
      <Field label="Address">
        <div className={s.address}>
          <AppSelect
            aria-label="Province / City"
            placeholder="Province / City"
            showSearch
            optionFilterProp="label"
            value={mctpvCd || undefined}
            options={provinces.map((p) => ({ label: p.mctpvNm, value: p.mctpvCd }))}
            onChange={(v) => {
              if (v !== mctpvCd) update({ mctpvCd: v, distCd: '' });
            }}
          />
          <AppSelect
            aria-label="District"
            placeholder="District"
            showSearch
            optionFilterProp="label"
            value={distCd || undefined}
            disabled={!mctpvCd}
            options={districts.map((p) => ({ label: p.distNm, value: p.distCd }))}
            onChange={(v) => update({ distCd: v })}
          />
        </div>
        <TextInput
          aria-label="Detailed address"
          placeholder="Detailed address"
          maxLength={500}
          value={adrDtl ?? ''}
          onChange={(ev) => update({ adrDtl: ev.target.value })}
        />
      </Field>
    </>
  );
}
