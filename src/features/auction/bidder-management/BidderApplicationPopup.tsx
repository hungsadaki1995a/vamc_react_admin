import { useTranslation } from 'react-i18next';
import i18n from '@/lib/i18n';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import type { BidderApplication, BidderDocument } from '@/api/auction/auction-api';
import { codeLabel } from '@/lib/i18n/code-label';
import { errorMessage, formatSysDateTime } from '@/utils/system-utils';
import { moneyText } from '../_shared/auction-constants';
import { AUCTION_MESSAGES } from '../_shared/auction-messages';
import AuctionPopup from '../_shared/AuctionPopup';
import { InfoField, InfoRow, InfoSection, InfoTable } from '../_shared/InfoTable';
import { useBidderApplication } from './use-bidders';
import styles from '../_shared/auction.module.scss';

// Auction Participation Application popup (VPA060502P02): what the bidder entered and agreed to, in the 08-BĐG form.

/** Clauses of the form (`auction.application.pledges`). */
const PLEDGES = ['1', '2', '3', '4'];

/** "Number (issuing authority, issue date)". */
function documentText(document?: BidderDocument): string {
  if (!document?.number) return '-';
  const issued = [document.issuingAuthority, document.issueDate?.replaceAll('/', '-')]
    .filter(Boolean)
    .join(', ');
  return issued ? `${document.number} (${issued})` : document.number;
}

function assetText({ bndNm, bndCd, crdtrNm }: BidderApplication): string {
  const name = bndNm || bndCd || '-';
  return crdtrNm ? i18n.t('auction.application.purchasedFrom', { name, creditor: crdtrNm }) : name;
}

export default function BidderApplicationPopup({
  bdrNo,
  onClose,
}: {
  bdrNo: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { data, isFetching, error } = useBidderApplication(bdrNo);
  return (
    <AuctionPopup
      title={t('auction.titles.application')}
      heading={
        <>
          {t('auction.titles.participationApplication')} <small>(08-BĐG)</small>
        </>
      }
      headingAlign="center"
      width={700}
      onCancel={onClose}
    >
      <LoadingSpinner spinning={isFetching && !data}>
        {data ? (
          <ApplicationForm application={data} />
        ) : (
          <div className={styles.notice}>{error ? errorMessage(error) : null}</div>
        )}
      </LoadingSpinner>
    </AuctionPopup>
  );
}

function ApplicationForm({ application }: { application: BidderApplication }) {
  const { t } = useTranslation();
  const { applicant = {}, pldgAgreDt } = application;
  const sections: { title: string; rows: [label: string, value: string][] }[] = [
    {
      title: t('auction.sections.applicant'),
      rows: [
        [t('auction.fields.type'), codeLabel('auction.memberTypes', applicant.memberType)],
        [t('auction.fields.applicationName'), applicant.name || '-'],
        [t('auction.fields.address'), applicant.address || '-'],
        [
          t('auction.fields.phoneEmail'),
          [applicant.phone, applicant.email].filter(Boolean).join(' / ') || '-',
        ],
        [t('auction.fields.representative'), applicant.representativeName || '-'],
        [t('auction.fields.idCardNumber'), documentText(applicant.identity)],
        [t('auction.fields.businessNumber'), documentText(applicant.businessRegistration)],
      ],
    },
    {
      title: t('auction.sections.appliedAsset'),
      rows: [
        [t('auction.fields.auctionNo'), application.auctnNo || '-'],
        [t('auction.fields.auctionAsset'), assetText(application)],
        [
          t('auction.fields.startingPrice'),
          application.lowstBidPrc === undefined
            ? '-'
            : t('auction.application.withoutVat', {
                price: moneyText(application.lowstBidPrc, application.crncCd),
              }),
        ],
      ],
    },
    {
      title: t('auction.sections.pledge'),
      rows: [
        ...PLEDGES.map((no): [string, string] => [
          no,
          codeLabel('auction.application.pledges', no),
        ]),
        [
          t('auction.fields.pledgeAgreement'),
          pldgAgreDt
            ? t('auction.application.agreedOnline', { date: formatSysDateTime(pldgAgreDt) })
            : '-',
        ],
      ],
    },
  ];
  return (
    <div className={`${styles.stack} ${styles.applicationForm}`}>
      {application.asSubmitted === false && (
        <div className={styles.notice}>{AUCTION_MESSAGES.applicationFromProfile}</div>
      )}
      {sections.map(({ title, rows }) => (
        <InfoSection key={title} title={title}>
          <InfoTable>
            {rows.map(([label, value]) => (
              <InfoRow key={label}>
                <InfoField label={label}>{value}</InfoField>
              </InfoRow>
            ))}
          </InfoTable>
        </InfoSection>
      ))}
    </div>
  );
}
