import type { FieldPath, FieldValues, UseFormSetError } from 'react-hook-form';
import { z } from 'zod';
import { SYS_MESSAGES } from '@/config/sys-messages';
import { apiErrorCode, apiValidationErrors } from '@/utils/system-utils';

// Shared helpers for register/edit forms built with react-hook-form + zod.
// Messages are functions so a schema defined at module level still follows the active language.

/** E01: required text (trimmed, must not be blank). */
export function zRequiredString(max?: number) {
  const base = z
    .string()
    .trim()
    .min(1, { error: () => SYS_MESSAGES.required });
  return max === undefined ? base : base.max(max);
}

/** Optional text (trimmed, may be blank). */
export function zOptionalString(max?: number) {
  const base = z.string().trim();
  return max === undefined ? base : base.max(max);
}

/** E01: a value that must be picked (select / radio). Empty string, null and undefined count as missing. */
export function zRequiredValue<T extends z.ZodType>(schema: T) {
  return z.preprocess(
    (value) => (value === '' || value === null ? undefined : value),
    schema
      .optional()
      .refine((value) => value !== undefined, { error: () => SYS_MESSAGES.required }),
  );
}

/** E01: a non-empty array (multi-select, checkbox group). */
export function zRequiredArray<T extends z.ZodType>(item: T) {
  return z.array(item).min(1, { error: () => SYS_MESSAGES.required });
}

/** Blank string → undefined, for optional request fields. */
export function blankToUndefined(value: string | null | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

/**
 * Shows a rejected save under the form fields; true when at least one field message was set
 * (the caller toasts otherwise). Same contract as `useFieldErrors().applyApiError`:
 * - `codeMap`: business error code → [field, message] (E02 duplicates, E03 formats…).
 * - 400 validation map: each request field goes to `fieldMap[field]`, or to the same-named
 *   form field when `fieldMap` is omitted. Unmapped fields are ignored.
 *
 * @example
 * catch (e) {
 *   const duplicate: [keyof Values, string] = ['groupCd', SYS_MESSAGES.duplicate('code')];
 *   if (!applyApiFormError(setError, e, { COD002: duplicate })) toast.error(errorMessage(e));
 * }
 */
export function applyApiFormError<T extends FieldValues>(
  setError: UseFormSetError<T>,
  error: unknown,
  codeMap: Partial<Record<string, [FieldPath<T>, string]>> = {},
  fieldMap?: Partial<Record<string, FieldPath<T>>>,
): boolean {
  const code = apiErrorCode(error);
  const target = code ? codeMap[code] : undefined;
  if (target) {
    setError(target[0], { type: 'server', message: target[1] }, { shouldFocus: true });
    return true;
  }
  const validation = apiValidationErrors(error);
  if (!validation) return false;
  let mapped = false;
  Object.entries(validation).forEach(([field, message]) => {
    const key = fieldMap ? fieldMap[field] : (field as FieldPath<T>);
    if (!key) return;
    setError(key, { type: 'server', message });
    mapped = true;
  });
  return mapped;
}
