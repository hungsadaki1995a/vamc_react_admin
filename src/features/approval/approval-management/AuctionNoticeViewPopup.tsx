import { useTranslation } from 'react-i18next';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import { SysField, SysFieldGrid, SysFormModal } from '@/components/common/sys-ui/SysFormUi';
import { useAuction } from '@/features/auction/auction-management/use-auctions';
import { moneyText } from '@/features/trade/_shared/application-display';
import { approvalDate, dateTimeText } from './approval-documents';

/** Auction registration details, read only ([View] of an Auction Notice approval). */
export default function AuctionNoticeViewPopup({
  auctnNo,
  onClose,
}: {
  auctnNo: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { data: auction, isFetching } = useAuction(auctnNo);
  const percent = (value?: number) => (value === undefined ? '-' : `${value}%`);

  const fields: [string, React.ReactNode][] = [
    [t('approval.management.fields.noticeNo'), auction?.ntcNo ?? auction?.auctnNo ?? auctnNo],
    [t('approval.management.auction.name'), auction?.auctnNm],
    [
      t('approval.management.fields.noticeType'),
      auction && t(`approval.management.noticeTypes.${auction.prntAuctnNo ? 'repeat' : 'new'}`),
    ],
    [t('approval.management.auction.method'), auction?.auctnType],
    [t('approval.management.auction.biddingType'), auction?.auctnBidType],
    [t('approval.management.fields.nplCode'), auction?.bndCd],
    [t('approval.management.fields.collateralCode'), auction?.cltrAstCd],
    [t('approval.management.auction.appraisedValue'), moneyText(auction?.apprc, auction?.crncCd)],
    [t('approval.management.fields.startingPrice'), moneyText(auction?.bgngPrc, auction?.crncCd)],
    [t('approval.management.auction.minimumBid'), moneyText(auction?.lowstBidPrc, auction?.crncCd)],
    [t('approval.management.auction.depositRate'), percent(auction?.granteAmtRt)],
    [
      t('approval.management.auction.noticePeriod'),
      `${approvalDate(auction?.pbancBgngDate)} ~ ${approvalDate(auction?.pbancEndDate)}`,
    ],
    [t('approval.management.fields.auctionDateTime'), dateTimeText(auction?.auctnBgngDt)],
  ];

  return (
    <SysFormModal
      open
      title={t('approval.management.auction.title')}
      onCancel={onClose}
      cancelText={t('messages.dialog.close')}
      width={960}
    >
      <LoadingSpinner spinning={isFetching && !auction}>
        <SysFieldGrid>
          {fields.map(([label, value]) => (
            <SysField key={label} label={label}>
              {value ?? '-'}
            </SysField>
          ))}
        </SysFieldGrid>
      </LoadingSpinner>
    </SysFormModal>
  );
}
