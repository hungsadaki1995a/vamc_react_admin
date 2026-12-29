import MemberDetailModal from '@/features/member/member-list/MemberDetailModal';
import { memberItemFor } from '@/features/member/member-list/use-members';
import CollateralDetailModal from '@/features/npl/collateral-asset-management/CollateralDetailModal';
import NplDetailModal from '@/features/npl/npl-management/NplDetailModal';
import BrokerageListView from '@/features/trade/_shared/BrokerageListView';
import { ConsultingViewer } from '@/features/trade/consulting-application-management/ViewConsultingApplication';
import ConsultingListView from '@/features/trade/consulting-contract-management/ConsultingListView';
import { PurchaseViewer } from '@/features/trade/purchase-application-management/ViewPurchaseApplication';
import ApplicationFormPopup from '@/features/trade/sale-application-management/ApplicationFormPopup';
import type { TradeAppKind } from '@/api/trade/trade-api';
import AuctionNoticeViewPopup from './AuctionNoticeViewPopup';

/** Business detail opened from Approval Management. */
export type ApprovalView =
  | { type: 'member' | 'npl' | 'collateral' | 'auction'; id: string }
  | { type: 'application'; kind: TradeAppKind; id: string }
  /** `termination`: the termination record instead of the contract. */
  | { type: 'contract'; kind: TradeAppKind; id: string; termination?: boolean };

const nothing = () => {};

/**
 * Read-only business details, shown whatever the employee's business menu access is (it grants no access to the
 * business screens): every popup here closes with [Close] only.
 */
export default function ApprovalTargetViewer({
  view,
  onClose,
}: {
  view: ApprovalView;
  onClose: () => void;
}) {
  switch (view.type) {
    case 'member':
      return (
        <MemberDetailModal visible readOnly member={memberItemFor(view.id)} onClose={onClose} />
      );
    case 'npl':
      return (
        <NplDetailModal
          bndCd={view.id}
          canWrite={false}
          findRow={() => undefined}
          onEdit={nothing}
          onClose={onClose}
        />
      );
    case 'collateral':
      return (
        <CollateralDetailModal
          cltrAstCd={view.id}
          canWrite={false}
          onEdit={nothing}
          onClose={onClose}
        />
      );
    case 'auction':
      return <AuctionNoticeViewPopup auctnNo={view.id} onClose={onClose} />;
    case 'application':
      if (view.kind === 'sale')
        return <ApplicationFormPopup srvcAplyId={view.id} onClose={onClose} />;
      return view.kind === 'purchase' ? (
        <PurchaseViewer id={view.id} onClose={onClose} />
      ) : (
        <ConsultingViewer id={view.id} onClose={onClose} />
      );
    case 'contract':
      return view.kind === 'consulting' ? (
        <ConsultingListView id={view.id} termination={view.termination} onClose={onClose} />
      ) : (
        <BrokerageListView
          kind={view.kind}
          id={view.id}
          termination={view.termination}
          onClose={onClose}
        />
      );
  }
}
