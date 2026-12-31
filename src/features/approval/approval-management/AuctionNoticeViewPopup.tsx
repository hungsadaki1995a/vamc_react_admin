import { useTranslation } from 'react-i18next';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import { SysField, SysFieldGrid, SysFormModal } from '@/components/common/sys-ui/SysFormUi';
import { AuctionFileList } from '@/features/auction/_shared/AuctionFiles';
import { depositAmountOf } from '@/features/auction/_shared/auction-constants';
import { useAuction } from '@/features/auction/auction-management/use-auctions';
import { moneyText } from '@/features/trade/_shared/application-display';
import { dateTimeText } from './approval-documents';
import styles from '@/features/auction/_shared/auction.module.scss';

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
  const price = auction?.lowstBidPrc;
  const money = (value?: number) => moneyText(value, auction?.crncCd);

  const fields: [string, React.ReactNode][] = [
    [t('approval.management.fields.noticeNo'), auction?.ntcNo ?? auction?.auctnNo ?? auctnNo],
    [t('approval.management.auction.name'), auction?.auctnNm],
    [
      t('approval.management.fields.noticeType'),
      auction && t(`approval.management.noticeTypes.${auction.prntAuctnNo ? 'repeat' : 'new'}`),
    ],
    [t('approval.management.fields.nplCode'), auction?.bndCd],
    [t('approval.management.fields.collateralCode'), auction?.cltrAstCd],
    [t('approval.management.fields.startingPrice'), money(price)],
    [
      t('approval.management.auction.depositRate'),
      auction?.granteAmtRt == null ? '-' : `${auction.granteAmtRt}%`,
    ],
    [
      t('approval.management.auction.depositAmount'),
      money(depositAmountOf(price, auction?.granteAmtRt)),
    ],
    [t('approval.management.auction.participationFee'), money(auction?.ptcpFeeAmt)],
    [t('approval.management.auction.bidIncrement'), money(auction?.lowstBidUntprc)],
    [
      t('approval.management.auction.noticeStart'),
      dateTimeText(auction?.pbancBgngDt ?? auction?.pbancBgngDate),
    ],
    [t('approval.management.auction.applicationDeadline'), dateTimeText(auction?.aplyEndDt)],
    [
      t('approval.management.fields.auctionDateTime'),
      `${dateTimeText(auction?.auctnBgngDt)} ~ ${dateTimeText(auction?.auctnEndDt)}`,
    ],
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
          <SysField label={t('approval.management.auction.documents')} span="full">
            <AuctionFileList files={auction?.documentFiles} />
          </SysField>
          <SysField label={t('approval.management.auction.details')} span="full">
            <span className={styles.multiline}>{auction?.infoRlsCn || '-'}</span>
          </SysField>
        </SysFieldGrid>
      </LoadingSpinner>
    </SysFormModal>
  );
}
