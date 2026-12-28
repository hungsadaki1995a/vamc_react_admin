import type { AuctionItem } from '@/api/auction/auction-api';
import { CodeBadge } from '../_shared/AuctionParts';
import { AUCTION_APPROVAL_STATUS, STEP_STATUS } from '../_shared/auction-constants';
import { StepCards } from '../_shared/StepCards';
import { isPreDisplayChecked } from './auction-form';

/** Auction Information → Notice Posting. */
export default function AuctionStepCards({
  auction,
  expanded,
  onToggle,
}: {
  /** null = register. */
  auction: AuctionItem | null;
  expanded?: number[];
  onToggle?: (index: number) => void;
}) {
  return (
    <StepCards
      expanded={expanded}
      onToggle={onToggle}
      steps={[
        {
          title: 'Auction Information',
          items: [
            {
              label: 'Approval',
              value: (
                <CodeBadge specs={AUCTION_APPROVAL_STATUS} code={auction?.pbancSttsCd ?? 'DR'} />
              ),
            },
            {
              label: 'Auction Information',
              value: auction ? <CodeBadge specs={STEP_STATUS} code="Y" /> : 'In Progress',
            },
          ],
        },
        {
          title: 'Notice Posting',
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
