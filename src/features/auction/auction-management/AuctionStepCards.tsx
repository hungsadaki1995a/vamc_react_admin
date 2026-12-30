import StatusBadge from '@/components/common/badge/StatusBadge';
import type { Phase } from '@/features/trade/_shared/ApplicationFields';
import type { AuctionItem } from '@/api/auction/auction-api';
import { CodeBadge } from '../_shared/AuctionParts';
import { AUCTION_APPROVAL_STATUS, STEP_STATUS } from '../_shared/auction-constants';
import { StepCards } from '../_shared/StepCards';
import { AUCTION_STEP_TITLES, isPreDisplayChecked } from './auction-form';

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
  return (
    <StepCards
      onSelect={onSelect}
      steps={[
        {
          title: AUCTION_STEP_TITLES[0],
          phase: phases[0],
          items: [
            {
              label: 'Approval',
              value: (
                <CodeBadge specs={AUCTION_APPROVAL_STATUS} code={auction?.pbancSttsCd ?? 'DR'} />
              ),
            },
            {
              label: 'Auction Information',
              value: auction ? (
                <CodeBadge specs={STEP_STATUS} code="Y" />
              ) : (
                <StatusBadge>In Progress</StatusBadge>
              ),
            },
          ],
        },
        {
          title: AUCTION_STEP_TITLES[1],
          phase: phases[1],
          disabled: phases[1] === 'next',
          items: [
            {
              label: 'Pre-display Check',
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
