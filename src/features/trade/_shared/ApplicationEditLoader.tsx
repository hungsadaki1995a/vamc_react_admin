import { useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import Popup from '@/components/common/popup/Popup';
import type { TradeAppKind, TradeApplicationDetail } from '@/api/trade/trade-api';
import { EditFooter } from './PopupFooters';
import { useApplicationEditForm } from './use-application-details';
import { useTradeApplication } from './use-trade-applications';
import form from './application-form.module.scss';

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
  /** Title of the popup shown while loading. */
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
  const failed = isError || editForm.isError;
  if (!detail)
    return (
      <Popup
        open
        width={1200}
        className={form.popup}
        title={title}
        onCancel={onClose}
        footer={<EditFooter disabled onCancel={onClose} />}
      >
        <LoadingSpinner spinning={!failed}>
          <div style={{ minHeight: 240 }}>{failed ? t('messages.trade.loadFailed') : null}</div>
        </LoadingSpinner>
      </Popup>
    );
  return <>{children(detail)}</>;
}
