import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNotify } from '@/hooks/use-notify';
import type { BrokerageKind } from '@/api/trade/brokerage-contract-api';
import { errorMessage } from '@/utils/system-utils';
import { text } from './application-display';
import { bc } from './brokerage-contract-display';
import { useDiscontinueContract } from './use-brokerage-contracts';

/** [Discontinue Contract] of Edit: opens the reason; [Save] then asks and discontinues. */
export function useDiscontinuation(kind: BrokerageKind, id: string) {
  const { t } = useTranslation();
  const { toast, dialog } = useNotify();
  const mutation = useDiscontinueContract();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  const change = (value: string) => {
    setReason(value);
    setError('');
  };

  return {
    open,
    reason,
    error,
    pending: mutation.isPending,
    change,
    toggle: () => {
      setOpen((value) => !value);
      change('');
    },
    /** `unsaved`: the form has changes, which a discontinuation does not keep. */
    submit: (unsaved: boolean, onDone: () => void) => {
      if (!reason.trim()) {
        setError(text('messages.sys.fieldRequired', { label: bc('discontinue.reason') }));
        return;
      }
      // A sale contract has its own wording (it has a listed NPL) and a red [Discontinue].
      const confirmation =
        kind === 'sale'
          ? {
              content: [bc('sale.confirmDiscontinue'), unsaved && bc('sale.unsavedChangesLost')]
                .filter(Boolean)
                .join(' '),
              okText: bc('sale.discontinueAction'),
              cancelText: t('messages.dialog.cancel'),
              okType: 'danger' as const,
            }
          : {
              content: bc(
                unsaved ? 'messages.confirmDiscontinueUnsaved' : 'messages.confirmDiscontinue',
              ),
            };
      dialog.confirm({
        ...confirmation,
        onOk: async () => {
          try {
            await mutation.mutateAsync({ kind, id, reason: reason.trim() });
          } catch (failure) {
            toast.error(errorMessage(failure));
            return;
          }
          toast.success(bc('messages.discontinued'));
          onDone();
        },
      });
    },
  };
}

export type Discontinuation = ReturnType<typeof useDiscontinuation>;
