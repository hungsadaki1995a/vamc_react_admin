import type { SaveTradeApplicationRequest } from '@/api/trade/trade-api';
export type Contact = Pick<
  SaveTradeApplicationRequest,
  'telCtrCd' | 'telNo' | 'mctpvCd' | 'distCd' | 'adrDtl'
>;
export function contactError(contact: Contact) {
  if (contact.telCtrCd !== undefined && !/^\+?\d{1,5}$/.test(contact.telCtrCd))
    return 'Enter a valid country code.';
  if (contact.telNo !== undefined && !/^\d{6,15}$/.test(contact.telNo))
    return 'Enter a phone number with 6 to 15 digits.';
  if (contact.mctpvCd !== undefined && !contact.distCd) return 'Select a district.';
  if (contact.adrDtl !== undefined && !contact.adrDtl.trim()) return 'Enter the detailed address.';
}
