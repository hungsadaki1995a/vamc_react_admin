import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import type { BidderApplication, BidderDocument } from '@/api/auction/auction-api';
import { errorMessage, formatSysDateTime } from '@/utils/system-utils';
import { MEMBER_TYPE_LABELS, moneyText } from '../_shared/auction-constants';
import { AUCTION_MESSAGES } from '../_shared/auction-messages';
import AuctionPopup from '../_shared/AuctionPopup';
import { InfoField, InfoRow, InfoSection, InfoTable } from '../_shared/InfoTable';
import { useBidderApplication } from './use-bidders';
import styles from '../_shared/auction.module.scss';

// Auction Participation Application popup (VPA060502P02): what the bidder entered and agreed to, in the 08-BĐG form.

/** Clauses of the form. */
const PLEDGES = [
  'I have checked the auction asset documents and Auction Rules and apply voluntarily',
  'Participate by the auction method set by VAMC (online)',
  'Comply with the Auction Rules and related laws',
  'Not subject to the participation restrictions in Article 2, Clause 2 of the Auction Rules',
];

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
  return crdtrNm ? `${name} (purchased by VAMC from ${crdtrNm})` : name;
}

export default function BidderApplicationPopup({
  bdrNo,
  onClose,
}: {
  bdrNo: string;
  onClose: () => void;
}) {
  const { data, isFetching, error } = useBidderApplication(bdrNo);
  return (
    <AuctionPopup
      title="Application"
      heading={
        <>
          Auction Participation Application <small>(08-BĐG)</small>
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
  const { applicant = {}, pldgAgreDt } = application;
  const sections: { title: string; rows: [label: string, value: string][] }[] = [
    {
      title: 'Applicant',
      rows: [
        ['Type', MEMBER_TYPE_LABELS[applicant.memberType ?? ''] ?? '-'],
        ['Name', applicant.name || '-'],
        ['Address', applicant.address || '-'],
        ['Phone / Email', [applicant.phone, applicant.email].filter(Boolean).join(' / ') || '-'],
        ['Representative', applicant.representativeName || '-'],
        ['ID Card Number', documentText(applicant.identity)],
        ['Business Registration Number', documentText(applicant.businessRegistration)],
      ],
    },
    {
      title: 'Applied Asset',
      rows: [
        ['Auction No.', application.auctnNo || '-'],
        ['Auction Asset', assetText(application)],
        [
          'Starting Price',
          application.lowstBidPrc === undefined
            ? '-'
            : `${moneyText(application.lowstBidPrc, application.crncCd)} (VAT not applied)`,
        ],
      ],
    },
    {
      title: 'Pledge',
      rows: [
        ...PLEDGES.map((text, index): [string, string] => [String(index + 1), text]),
        ['Pledge Agreement', pldgAgreDt ? `${formatSysDateTime(pldgAgreDt)} (Online)` : '-'],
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
