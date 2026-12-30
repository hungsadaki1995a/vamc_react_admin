import { useTranslation } from 'react-i18next';
import i18n from '@/lib/i18n';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import Popup from '@/components/common/popup/Popup';
import { SysButton } from '@/components/common/sys-ui/SysListUi';
import type { AuctionResult } from '@/api/auction/auction-api';
import { errorMessage, formatSysDateTime } from '@/utils/system-utils';
import {
  AUCTION_RESULT,
  auctionResultOf,
  auctionTargetText,
  codeText,
  moneyText,
  nplText,
  numberText,
} from '../_shared/auction-constants';
import { useAuctionDocument } from './use-live-auctions';
import type { AuctionDocumentKind } from './use-live-auctions';
import styles from '../_shared/auction.module.scss';

// Auction Record and Winning Bid Certificate: the server returns the data (not a file), shown here as a
// printable document. The auction minutes (15-ĐDG) are a PDF of the server, opened from the detail popup.

const titleOf = (kind: AuctionDocumentKind) =>
  i18n.t(kind === 'record' ? 'auction.titles.auctionRecord' : 'auction.titles.winningCertificate');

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
  const { t } = useTranslation();
  const { data, isFetching, error } = useAuctionDocument(kind, auctnNo);

  return (
    <Popup
      open
      width={920}
      title={titleOf(kind)}
      onCancel={onClose}
      footer={
        <div className={styles.rowActions}>
          {data && (
            <SysButton look="outline" onClick={() => window.print()}>
              {t('auction.actions.print')}
            </SysButton>
          )}
          <SysButton look="primary" onClick={onClose}>
            {t('common.close')}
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
  const { t } = useTranslation();
  const auction = result.auction;
  const currency = auction?.crncCd ?? 'VND';
  const bids = result.bids ?? [];
  return (
    <div className={styles.document} data-auction-document>
      <h2 className={styles.documentTitle}>{titleOf(kind)}</h2>
      <div className={styles.documentSubtitle}>
        {auction?.auctnNo ?? auctnNo}
        {auction?.auctnCycl
          ? ` · ${t('auction.document.round', { round: auction.auctnCycl })}`
          : ''}
      </div>

      <div className={styles.documentSection}>{t('auction.sections.auctionInformation')}</div>
      <table className={styles.documentTable}>
        <tbody>
          <tr>
            <th>{t('auction.fields.auctionName')}</th>
            <td>{auction?.auctnNm ?? '-'}</td>
          </tr>
          <tr>
            <th>{t('auction.fields.npl')}</th>
            <td>{auction ? nplText(auction) : '-'}</td>
          </tr>
          <tr>
            <th>{t('auction.fields.auctionAsset')}</th>
            <td>{auction ? auctionTargetText(auction) : '-'}</td>
          </tr>
          <tr>
            <th>{t('auction.fields.startingPrice')}</th>
            <td>{moneyText(auction?.lowstBidPrc, currency)}</td>
          </tr>
          <tr>
            <th>{t('auction.fields.auctionDate')}</th>
            <td>
              {formatSysDateTime(auction?.actlBgngDt ?? auction?.auctnBgngDt)} ~{' '}
              {formatSysDateTime(auction?.actlEndDt ?? auction?.auctnEndDt)}
            </td>
          </tr>
          <tr>
            <th>{t('auction.fields.venue')}</th>
            <td>{t('auction.document.system')}</td>
          </tr>
        </tbody>
      </table>

      <div className={styles.documentSection}>{t('auction.fields.result')}</div>
      <table className={styles.documentTable}>
        <tbody>
          <tr>
            <th>{t('auction.fields.result')}</th>
            <td>{codeText(AUCTION_RESULT, auctionResultOf(result.auctnSttsCd))}</td>
          </tr>
          <tr>
            <th>{t('auction.fields.participants')}</th>
            <td>{numberText(result.participantCount ?? 0)}</td>
          </tr>
          <tr>
            <th>{t('auction.fields.totalBids')}</th>
            <td>{numberText(result.totalBidCount ?? 0)}</td>
          </tr>
          <tr>
            <th>{t('auction.fields.winningBidder')}</th>
            <td>
              {result.winnerNm ?? '-'}
              {result.winnerBdrNo
                ? ` ${t('auction.document.bidderNo', { no: result.winnerBdrNo })}`
                : ''}
              {result.winnerMbrNo
                ? ` · ${t('auction.document.memberNo', { no: result.winnerMbrNo })}`
                : ''}
            </td>
          </tr>
          <tr>
            <th>{t('auction.fields.winningPrice')}</th>
            <td>{moneyText(result.scsbdAmt, currency)}</td>
          </tr>
          <tr>
            <th>{t('auction.fields.deposit')}</th>
            <td>{moneyText(result.grnteAmt, currency)}</td>
          </tr>
          <tr>
            <th>{t('auction.fields.balance')}</th>
            <td>{moneyText(result.balPayAmt, currency)}</td>
          </tr>
          <tr>
            <th>{t('auction.fields.lastBidTime')}</th>
            <td>{formatSysDateTime(result.lastBidDt, { withSeconds: true })}</td>
          </tr>
          <tr>
            <th>{t('auction.fields.awardTime')}</th>
            <td>{formatSysDateTime(result.scsbdDt, { withSeconds: true })}</td>
          </tr>
        </tbody>
      </table>

      {kind === 'record' && (
        <>
          <div className={styles.documentSection}>{t('auction.sections.bidRecords')}</div>
          <table className={styles.documentTable} data-kind="bids">
            <thead>
              <tr>
                <th>{t('auction.fields.rowNo')}</th>
                <th>{t('auction.fields.bidTime')}</th>
                <th>{t('auction.fields.bidderNo')}</th>
                <th>{t('auction.fields.bidder')}</th>
                <th>{t('auction.fields.bidPrice')}</th>
              </tr>
            </thead>
            <tbody>
              {bids.length === 0 && (
                <tr>
                  <td colSpan={5} data-align="center">
                    {t('auction.document.noBids')}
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
