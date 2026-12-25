import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import Popup from '@/components/common/popup/Popup';
import { SysButton } from '@/components/common/sys-ui/SysListUi';
import { SYS_DIALOG_LABELS } from '@/config/sys-messages';
import type { AuctionResult } from '@/api/auction/auction-api';
import { errorMessage, formatSysDateTime } from '@/utils/system-utils';
import {
  AUCTION_RESULT,
  auctionResultOf,
  auctionTargetText,
  codeText,
  moneyText,
  nplText,
} from '../_shared/auction-constants';
import { useAuctionDocument } from './use-live-auctions';
import type { AuctionDocumentKind } from './use-live-auctions';
import styles from '../_shared/auction.module.scss';

// Auction Record and Winning Bid Certificate: the server returns the data (not a file), shown here as a
// printable document. The official forms of the design (15-ĐDG minutes) are not issued by the backend yet.

const TITLES: Record<AuctionDocumentKind, string> = {
  record: 'Auction Record',
  certificate: 'Winning Bid Certificate',
};

export interface AuctionDocumentPopupProps {
  kind: AuctionDocumentKind;
  auctnNo: string;
  onClose: () => void;
}

export default function AuctionDocumentPopup({
  kind,
  auctnNo,
  onClose,
}: AuctionDocumentPopupProps) {
  const { data, isFetching, error } = useAuctionDocument(kind, auctnNo);

  return (
    <Popup
      open
      width={920}
      title={TITLES[kind]}
      onCancel={onClose}
      footer={
        <div className={styles.rowActions}>
          {data && (
            <SysButton look="outline" onClick={() => window.print()}>
              Print
            </SysButton>
          )}
          <SysButton look="primary" onClick={onClose}>
            {SYS_DIALOG_LABELS.close}
          </SysButton>
        </div>
      }
    >
      <LoadingSpinner spinning={isFetching && !data}>
        {data ? (
          <AuctionDocument kind={kind} auctnNo={auctnNo} result={data} />
        ) : (
          <div className={styles.notice}>{error ? errorMessage(error) : null}</div>
        )}
      </LoadingSpinner>
    </Popup>
  );
}

function AuctionDocument({
  kind,
  auctnNo,
  result,
}: {
  kind: AuctionDocumentKind;
  auctnNo: string;
  result: AuctionResult;
}) {
  const auction = result.auction;
  const currency = auction?.crncCd ?? 'VND';
  const bids = result.bids ?? [];
  return (
    <div className={styles.document} data-auction-document>
      <h2 className={styles.documentTitle}>{TITLES[kind]}</h2>
      <div className={styles.documentSubtitle}>
        {auction?.auctnNo ?? auctnNo}
        {auction?.auctnCycl ? ` · Round ${auction.auctnCycl}` : ''}
      </div>

      <div className={styles.documentSection}>Auction Information</div>
      <table className={styles.documentTable}>
        <tbody>
          <tr>
            <th>Auction Name</th>
            <td>{auction?.auctnNm ?? '-'}</td>
          </tr>
          <tr>
            <th>NPL</th>
            <td>{auction ? nplText(auction) : '-'}</td>
          </tr>
          <tr>
            <th>Auction Asset</th>
            <td>{auction ? auctionTargetText(auction) : '-'}</td>
          </tr>
          <tr>
            <th>Starting Price</th>
            <td>{moneyText(auction?.lowstBidPrc, currency)}</td>
          </tr>
          <tr>
            <th>Auction Date</th>
            <td>
              {formatSysDateTime(auction?.actlBgngDt ?? auction?.auctnBgngDt)} ~{' '}
              {formatSysDateTime(auction?.actlEndDt ?? auction?.auctnEndDt)}
            </td>
          </tr>
          <tr>
            <th>Auction Venue</th>
            <td>VAMC Online Auction System</td>
          </tr>
        </tbody>
      </table>

      <div className={styles.documentSection}>Result</div>
      <table className={styles.documentTable}>
        <tbody>
          <tr>
            <th>Result</th>
            <td>{codeText(AUCTION_RESULT, auctionResultOf(result.auctnSttsCd))}</td>
          </tr>
          <tr>
            <th>Participants</th>
            <td>{result.participantCount ?? 0}</td>
          </tr>
          <tr>
            <th>Total Bids</th>
            <td>{result.totalBidCount ?? 0}</td>
          </tr>
          <tr>
            <th>Winning Bidder</th>
            <td>
              {result.winnerNm ?? '-'}
              {result.winnerBdrNo ? ` (Bidder No. ${result.winnerBdrNo})` : ''}
              {result.winnerMbrNo ? ` · Member No. ${result.winnerMbrNo}` : ''}
            </td>
          </tr>
          <tr>
            <th>Winning Price</th>
            <td>{moneyText(result.scsbdAmt, currency)}</td>
          </tr>
          <tr>
            <th>Deposit</th>
            <td>{moneyText(result.grnteAmt, currency)}</td>
          </tr>
          <tr>
            <th>Balance to Pay</th>
            <td>{moneyText(result.balPayAmt, currency)}</td>
          </tr>
          <tr>
            <th>Last Bid Time</th>
            <td>{formatSysDateTime(result.lastBidDt, { withSeconds: true })}</td>
          </tr>
          <tr>
            <th>Award Time</th>
            <td>{formatSysDateTime(result.scsbdDt, { withSeconds: true })}</td>
          </tr>
        </tbody>
      </table>

      {kind === 'record' && (
        <>
          <div className={styles.documentSection}>Bid Records</div>
          <table className={styles.documentTable} data-kind="bids">
            <thead>
              <tr>
                <th>No.</th>
                <th>Bid Time</th>
                <th>Bidder No.</th>
                <th>Bidder</th>
                <th>Bid Price</th>
              </tr>
            </thead>
            <tbody>
              {bids.length === 0 && (
                <tr>
                  <td colSpan={5} data-align="center">
                    No bids.
                  </td>
                </tr>
              )}
              {bids.map((bid, index) => (
                <tr key={bid.bidNo}>
                  <td data-align="center">{bid.seq ?? index + 1}</td>
                  <td data-align="center">{formatSysDateTime(bid.bidDt, { withSeconds: true })}</td>
                  <td data-align="center">{bid.bdrNo ?? '-'}</td>
                  <td>{bid.bidderNm ?? '-'}</td>
                  <td data-align="right">{moneyText(bid.bidAmt, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}
