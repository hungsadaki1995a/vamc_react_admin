import { useTranslation } from 'react-i18next';
import StatusBadge from '@/components/common/badge/StatusBadge';
import type { Phase } from '@/features/trade/_shared/ApplicationFields';
import type { AuctionItem } from '@/api/auction/auction-api';
import { CodeBadge } from '../_shared/AuctionParts';
import { AUCTION_APPROVAL_STATUS, STEP_STATUS } from '../_shared/auction-constants';
import { StepCards } from '../_shared/StepCards';
import { auctionStepTitles, isPreDisplayChecked } from './auction-form';

/** Auction Information → Notice Posting. */
export default function AuctionStepCards({
  auction,
  phases,
  onSelect,
}: {
  /** null = register. */
  auction: AuctionItem | null;
  phases: [Phase, Phase];
  onSelect: (index: number) => void;
}) {
  const { t } = useTranslation();
  return (
    <StepCards
      onSelect={onSelect}
      steps={[
        {
          title: auctionStepTitles()[0],
          phase: phases[0],
          items: [
            {
              label: t('auction.fields.approval'),
              value: (
                <CodeBadge specs={AUCTION_APPROVAL_STATUS} code={auction?.pbancSttsCd ?? 'DR'} />
              ),
            },
            {
              label: t('auction.sections.auctionInformation'),
              value: auction ? (
                <CodeBadge specs={STEP_STATUS} code="Y" />
              ) : (
                <StatusBadge>{t('auction.form.inProgress')}</StatusBadge>
              ),
            },
          ],
        },
        {
          title: auctionStepTitles()[1],
          phase: phases[1],
          disabled: phases[1] === 'next',
          items: [
            {
              label: t('auction.sections.preDisplayCheck'),
              value: (
                <CodeBadge
                  specs={STEP_STATUS}
                  code={auction && isPreDisplayChecked(auction) ? 'Y' : 'N'}
                />
              ),
            },
          ],
        },
      ]}
    />
  );
}
