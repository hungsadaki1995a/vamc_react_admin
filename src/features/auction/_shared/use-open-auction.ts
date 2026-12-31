import { useState } from 'react';
import { useApiQuery } from '@/hooks/use-api-query';
import type { getBidderAuctions, getLiveAuctions } from '@/api/auction/auction-api';
import type { AuctionItem } from '@/api/auction/auction-api';
import type { PageResponse } from '@/api/common/api-utils';

/** Enough for a partial match on a full auction number. */
const LOOKUP_SIZE = 20;

const findRow = (rows: AuctionItem[] | undefined, auctnNo?: string) =>
  rows?.find((row) => row.auctnNo === auctnNo);

/**
 * Auction whose popup is open on a board. It follows the list; when an action takes the row out of the filtered
 * list (e.g. the last pending bidder is approved), the row is read again by its number so the popup stays open.
 */
export function useOpenAuction(
  board: 'bidder' | 'live',
  rows: AuctionItem[] | undefined,
  loadBoard: typeof getBidderAuctions | typeof getLiveAuctions,
) {
  const [opened, setOpened] = useState<AuctionItem | null>(null);
  const auctnNo = opened?.auctnNo;
  const listed = findRow(rows, auctnNo);
  const { data } = useApiQuery<PageResponse<AuctionItem>>(
    ['auction', 'open-auction', board, auctnNo],
    () => loadBoard({ searchType: 'AUCTN_NO', keyword: auctnNo }, { page: 1, size: LOOKUP_SIZE }),
    { enabled: opened !== null && !listed, gcTime: 0 },
  );

  return {
    selected: listed ?? findRow(data?.content, auctnNo) ?? opened,
    open: (row: AuctionItem) => setOpened(row),
    close: () => setOpened(null),
  };
}
