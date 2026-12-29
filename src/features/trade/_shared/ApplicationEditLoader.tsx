import { useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import Popup from '@/components/common/popup/Popup';
import type { TradeAppKind, TradeApplicationDetail } from '@/api/trade/trade-api';
import { useApplicationEditForm } from './use-application-details';
import { useTradeApplication } from './use-trade-applications';

/**
 * Edit starts from the application as it is now, not from a cached copy. An offline application is edited with its
 * contact values in clear (the details mask them), read from the edit form.
 */
export default function ApplicationEditLoader({
  kind,
  id,
  title,
  onClose,
  children,
}: {
  kind: TradeAppKind;
  id: string;
  /** Title of the small popup shown while loading. */
  title: string;
  onClose: () => void;
  children: (detail: TradeApplicationDetail) => ReactNode;
}) {
  const { t } = useTranslation();
  const { data, isFetching, isFetchedAfterMount, isError } = useTradeApplication(kind, id, true);
  const [detail, setDetail] = useState<typeof data>();
  const clear = data?.aplyPathCd === 'MANL' && (data.availableActions?.includes('UPDATE') ?? true);
  const editForm = useApplicationEditForm(kind, id, clear);
  const fresh = clear ? editForm.data : data;
  if (!detail && data?.srvcAplyId === id && fresh && isFetchedAfterMount && !isFetching)
    setDetail(fresh);
  if (!detail)
    return (
      <Popup
        open
        width={480}
        title={title}
        onCancel={onClose}
        cancelText={t('messages.dialog.close')}
      >
        {isError || editForm.isError ? t('messages.trade.loadFailed') : '…'}
      </Popup>
    );
  return <>{children(detail)}</>;
}
