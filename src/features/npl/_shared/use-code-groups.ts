import { useApiQuery } from '@/hooks/use-api-query';
import type { CodeSelectOption } from '@/hooks/use-common-codes';
import { getCodeGroups } from '@/api/common/common-code-api';
import type { CodeLookup } from '@/api/common/common-code-api';

// Common codes of the NPL register / edit popups and filters (`/api/v1/codes/{groups}`).

const NO_CODES: Record<string, CodeLookup[]> = {};

/** Active codes of the groups in one call (`/api/v1/codes/{groups}`), in server order, kept for 5 minutes. */
export function useCodeGroups(groups: readonly string[]): Record<string, CodeLookup[]> {
  const { data = NO_CODES } = useApiQuery<Record<string, CodeLookup[]>>(
    ['codes', ...groups],
    () => getCodeGroups([...groups]),
    { staleTime: 5 * 60 * 1000 },
  );
  return data;
}

export const toCodeOptions = (codes: CodeLookup[] = []): CodeSelectOption[] =>
  codes.map(({ cd, cdNm }) => ({ value: cd, label: cdNm }));
