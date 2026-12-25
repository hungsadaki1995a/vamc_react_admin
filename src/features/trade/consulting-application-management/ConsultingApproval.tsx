import ApplicationApproval from '../_shared/ApplicationApproval';
import { consulting } from '../_shared/application-display';
import { itemName } from './consulting-display';

/** [Request Approval] of a consulting application: the consulting item beside the common rows. */
export default function ConsultingApproval(props: {
  id: string;
  onClose: () => void;
  onSent: () => void;
}) {
  return (
    <ApplicationApproval
      kind="consulting"
      {...props}
      details={(info) => [
        { label: consulting('form.item'), value: info.feeArtclNm && itemName(info.feeArtclNm) },
      ]}
    />
  );
}
