import { useState } from 'react';
import type { ContractKind } from '@/api/trade/brokerage-contract-api';
import { ChangeHistoryPopup } from './ApplicationHistory';
import { useBrokerageChanges } from './use-brokerage-contracts';

/** Change history of a contract (VPA021800P01). */
export default function BrokerageContractHistory({
  kind,
  id,
  onClose,
}: {
  kind: ContractKind;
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
