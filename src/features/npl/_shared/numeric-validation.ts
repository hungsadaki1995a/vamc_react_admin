import i18n from '@/lib/i18n';

const formats = {
  integer: /^\d+$/,
  decimal: /^\d+(?:\.\d+)?$/,
  signed: /^-?\d+(?:\.\d+)?$/,
  money: /^\d+(?:\.\d{1,2})?$/,
  digits: /^\d+$/,
};

/** Normalize a decimal comma only when there is a single separator. Preserve errors for correction. */
export const decimalText = (text: string) =>
  /^-?\d*,\d*$/.test(text) ? text.replace(',', '.') : text;

/** Values in the API body are JSON numbers. Do not send a different value after conversion. */
function survivesSerialization(value: string) {
  const [whole, fraction = ''] = value.replace(/^-/, '').split('.');
  const canonical = [whole.replace(/^0+(?=\d)/, ''), fraction.replace(/0+$/, '')]
    .filter(Boolean)
    .join('.');
  const number = Math.abs(Number(value));
  if (!Number.isFinite(number)) return false;
  const [digits, exponent] = String(number).split('e-');
  // JSON uses exponent notation for positive values smaller than 0.000001.
  const serialized = exponent
    ? '0.' + '0'.repeat(Number(exponent) - 1) + digits.replace('.', '')
    : digits;
  return serialized === canonical;
}

export function numericError(value: string | undefined, kind: keyof typeof formats, max: number) {
  if (!value) return undefined;
  if (!formats[kind].test(value)) return i18n.t(`messages.npl.validation.${kind}`);
  if (value.length > max) return i18n.t('messages.npl.validation.length', { max });
  if (kind !== 'digits' && !survivesSerialization(value)) {
    return i18n.t('messages.npl.validation.precision');
  }
  return undefined;
}

export const moneyError = (value: string | undefined, currency: string) =>
  numericError(value, currency === 'VND' ? 'integer' : 'money', 24);
