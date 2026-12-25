import { useState } from 'react';
import type { BrokerageKind } from '@/api/trade/brokerage-contract-api';
import { ChangeHistoryPopup } from './ApplicationHistory';
import { useBrokerageChanges } from './use-brokerage-contracts';

/** Change history of a brokerage contract (VPA021800P01). */
export default function BrokerageContractHistory({
  kind,
  id,
  onClose,
}: {
  kind: BrokerageKind;
  id: string;
  onClose: () => void;
}) {
  const [page, setPage] = useState(1);
  const { data, isFetching, isError } = useBrokerageChanges(kind, id, page);
  return (
    <ChangeHistoryPopup
      data={data ?? undefined}
      isFetching={isFetching}
      isError={isError}
      page={page}
      onPage={setPage}
      onClose={onClose}
    />
  );
}
