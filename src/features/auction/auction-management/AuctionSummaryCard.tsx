import type { AuctionItem } from '@/api/auction/auction-api';
import { formatSysDateTime } from '@/utils/system-utils';
import { AuctionSummary, CodeBadge } from '../_shared/AuctionParts';
import {
  AUCTION_RESULT,
  AUCTION_STATUS,
  auctionResultOf,
  auctionStatusOf,
  auctionTargetText,
  depositAmountOf,
  moneyText,
  noticeTypeText,
} from '../_shared/auction-constants';

// Summary card of the register / edit / detail popups. `auctnNo` holds the notice number until the approval
// issues the auction number, as the design shows it.

export default function AuctionSummaryCard({ auction }: { auction?: AuctionItem | null }) {
  const currency = auction?.crncCd ?? 'VND';
  const deposit = depositAmountOf(auction?.lowstBidPrc, auction?.granteAmtRt);
  const result = auctionResultOf(auction?.auctnSttsCd);
  return (
    <AuctionSummary
      items={[
        {
          label: 'Auction No.',
          value: auction?.auctnNo ?? 'Created after approval',
          sub: auction && noticeTypeText(auction),
        },
        {
          label: 'Auction Status',
          value: <CodeBadge specs={AUCTION_STATUS} code={auctionStatusOf(auction?.auctnSttsCd)} />,
          sub: result && <CodeBadge specs={AUCTION_RESULT} code={result} />,
        },
        {
          label: 'Auction Name',
          value: auction?.auctnNm || '-',
          sub: auction && auctionTargetText(auction),
        },
        {
          label: 'Starting Price',
          value: moneyText(auction?.lowstBidPrc, currency),
          sub: deposit === undefined ? undefined : `Deposit ${moneyText(deposit, currency)}`,
        },
        {
          label: 'Auction Date',
          value: formatSysDateTime(auction?.auctnBgngDt),
          sub: auction && `~ ${formatSysDateTime(auction.auctnEndDt)}`,
        },
        { label: 'Staff in Charge', value: auction?.picNm || '-' },
      ]}
    />
  );
}
