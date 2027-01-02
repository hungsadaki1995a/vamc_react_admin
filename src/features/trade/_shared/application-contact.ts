import type { SaveTradeApplicationRequest } from '@/api/trade/trade-api';
import i18n from '@/lib/i18n';

export type Contact = Pick<
  SaveTradeApplicationRequest,
  'telCtrCd' | 'telNo' | 'mctpvCd' | 'distCd' | 'adrDtl'
>;

/** Changes against the stored application after an edit; a value equal to the stored one is no change. */
export function mergeContact(
  detail: Partial<Record<keyof Contact, unknown>>,
  changes: Contact,
  value: Contact,
): Contact {
  const next = { ...changes, ...value };
  for (const key of Object.keys(next) as (keyof Contact)[])
    if (next[key] === detail[key]) delete next[key];
  return next;
}

export function contactError(contact: Contact): string | undefined {
  if (contact.telCtrCd !== undefined && !/^\+?\d{1,5}$/.test(contact.telCtrCd))
    return i18n.t('messages.trade.countryCodeInvalid');
  if (contact.telNo !== undefined && !/^\d{6,15}$/.test(contact.telNo))
    return i18n.t('messages.trade.phoneInvalid');
  if (contact.mctpvCd !== undefined && !contact.distCd)
    return i18n.t('messages.trade.districtRequired');
  if (contact.adrDtl !== undefined && !contact.adrDtl.trim())
    return i18n.t('messages.trade.addressRequired');
  return undefined;
}
