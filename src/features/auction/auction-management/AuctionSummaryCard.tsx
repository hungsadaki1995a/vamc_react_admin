import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import type { AuctionItem } from '@/api/auction/auction-api';
import { formatSysDateTime } from '@/utils/system-utils';
import { AuctionSummary, CodeBadge } from '../_shared/AuctionParts';
import {
  AUCTION_RESULT,
  NOTICE_STATUS,
  auctionResultOf,
  badgeSpecs,
  depositAmountOf,
  moneyText,
  hasNoAuctionNo,
  noticeTypeText,
  timeText,
} from '../_shared/auction-constants';
import type { CodeBadgeSpec } from '../_shared/auction-constants';

// Summary card of the register / edit / detail popups. `auctnNo` holds the notice number until the approval
// issues the auction number, as the design shows it.

/** The draft is blue here and grey in the lists (design). */
const SUMMARY_NOTICE_STATUS: Record<string, CodeBadgeSpec> = {
  ...NOTICE_STATUS,
  ...badgeSpecs('noticeStatus', { DRAFT: { color: 'blue', variant: 'filled' } }),
};

/** "24-11-2026 10:00 ~ 10:30"; the end keeps its date when it is another day. */
function auctionDateText(auction?: AuctionItem | null): string {
  if (!auction?.auctnBgngDt) return '-';
  const start = formatSysDateTime(auction.auctnBgngDt);
  if (!auction.auctnEndDt) return start;
  const sameDay = dayjs(auction.auctnEndDt).isSame(auction.auctnBgngDt, 'day');
  return `${start} ~ ${sameDay ? timeText(auction.auctnEndDt) : formatSysDateTime(auction.auctnEndDt)}`;
}

export default function AuctionSummaryCard({
  auction,
  picNm,
}: {
  /** null = register. */
  auction: AuctionItem | null;
  /** Staff in Charge of a new auction. */
  picNm?: string;
}) {
  const { t } = useTranslation();
  const currency = auction?.crncCd ?? 'VND';
  const deposit = depositAmountOf(auction?.lowstBidPrc, auction?.granteAmtRt);
  const result = auctionResultOf(auction?.auctnSttsCd);
  const numbered = auction && !hasNoAuctionNo(auction);
  const noticeType = noticeTypeText(auction ?? {});
  return (
    <AuctionSummary
      items={[
        {
          label: t('auction.fields.auctionNo'),
          value: numbered ? auction.auctnNo : t('auction.form.createdAfterApproval'),
          badge: (
            <>
              <CodeBadge specs={SUMMARY_NOTICE_STATUS} code={auction?.noticeSttsCd ?? 'DRAFT'} />
              {result && <CodeBadge specs={AUCTION_RESULT} code={result} />}
            </>
          ),
          sub: auction && !numbered ? `${noticeType} (${auction.ntcNo})` : noticeType,
        },
        {
          label: t('auction.fields.auctionName'),
          value: auction?.auctnNm || '-',
          sub: auction?.cltrAstCd && `${t('auction.fields.collateral')} ${auction.cltrAstCd}`,
        },
        {
          label: t('auction.fields.startingPrice'),
          value: moneyText(auction?.lowstBidPrc, currency),
          sub:
            deposit === undefined
              ? undefined
              : `${t('auction.fields.deposit')} ${moneyText(deposit, currency)}`,
        },
        { label: t('auction.fields.auctionDate'), value: auctionDateText(auction) },
        { label: t('auction.fields.staffInCharge'), value: (auction?.picNm ?? picNm) || '-' },
      ]}
    />
  );
}
