import { searchNplCreditors } from '@/api/npl/npl-api';
import type { NplCreditor } from '@/api/npl/npl-api';

// The creditor of a document is read as two codes (bank, branch). Creditor Search lists the active branches ordered
// by both codes and filters by name only, so the row is looked for page by page, halving the range each time.

const PAGE_SIZE = 100;
const MAX_STEPS = 12;

/** Active branch with these codes, or nothing: then the creditor stays to be selected by hand. */
export async function findCreditor(
  bank?: string,
  branch?: string,
): Promise<NplCreditor | undefined> {
  const fnstCd = Number(bank);
  const fnstBrnchCd = Number(branch);
  if (!bank || !branch || !Number.isFinite(fnstCd) || !Number.isFinite(fnstBrnchCd))
    return undefined;
  const distance = (row: NplCreditor) => row.fnstCd - fnstCd || row.fnstBrnchCd - fnstBrnchCd;

  let low = 1;
  let high = 1;
  let page = 1;
  try {
    for (let step = 0; step < MAX_STEPS && low <= high; step += 1) {
      const { data } = await searchNplCreditors({}, { page, size: PAGE_SIZE });
      const rows = data?.content ?? [];
      const found = rows.find((row) => distance(row) === 0);
      if (found) return found;
      if (rows.length === 0) return undefined;
      if (step === 0) high = data?.totalPages ?? 1;
      if (distance(rows[0]) > 0) high = page - 1;
      else if (distance(rows[rows.length - 1]) < 0) low = page + 1;
      else return undefined;
      page = Math.floor((low + high) / 2);
    }
  } catch {
    // Not found is not an error of the popup: the creditor is selected by hand
  }
  return undefined;
}
