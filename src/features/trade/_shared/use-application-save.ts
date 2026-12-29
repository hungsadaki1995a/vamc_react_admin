import { useTranslation } from 'react-i18next';
import { useNotify } from '@/hooks/use-notify';
import { getTradeApplication } from '@/api/trade/trade-api';
import type {
  SaveTradeApplicationRequest,
  TradeAppKind,
  TradeApplicationDetail,
} from '@/api/trade/trade-api';
import { errorMessage } from '@/utils/system-utils';
import {
  useCancelApplication,
  useCheckApplicationDocuments,
} from './use-trade-application-actions';
import { useSaveTradeApplication, useUploadFormScans } from './use-trade-application-form';
import {
  useChangeTradeApplicationOfficer,
  useReceiptTradeApplication,
} from './use-trade-applications';
import type { useApplicationDocuments } from './use-application-documents';

type Documents = ReturnType<typeof useApplicationDocuments>;

export interface ApplicationChanges {
  /** Changed fields only: the server keeps the ones left out. */
  body: SaveTradeApplicationRequest;
  /** Documents attached in the popup, uploaded with the save. */
  files: File[];
  documents: Documents;
  /** The staff in charge when it changed, else null. */
  staff: { no: string } | null;
}

/**
 * [Register], [Save] and the discontinuation of the Register / Edit popup. One click is several server calls
 * (application, document check, receipt or staff change); each reports its result with a toast and closes the popup
 * through `onClose` once something was stored.
 */
export function useApplicationSave(kind: TradeAppKind, onClose: () => void) {
  const { t } = useTranslation();
  const { toast } = useNotify();
  const save = useSaveTradeApplication();
  const upload = useUploadFormScans();
  const cancel = useCancelApplication();
  const check = useCheckApplicationDocuments();
  const change = useChangeTradeApplicationOfficer();
  const receive = useReceiptTradeApplication();
  const saving = [save, upload, cancel, check, change, receive].some((m) => m.isPending);

  const register = async (
    body: SaveTradeApplicationRequest,
    files: File[],
    documents: Documents,
  ) => {
    try {
      const scans = files.length ? await upload.mutateAsync({ kind, files }) : undefined;
      const result = await save.mutateAsync({
        kind,
        id: null,
        body: { ...body, scanFileId: scans?.fileUnqId },
      });
      // The checklist exists only once the application does.
      if (documents.changed) {
        try {
          const id = result.data?.srvcAplyId;
          if (!id) throw new Error(t('messages.trade.documentsNotSaved'));
          const checklist = (await getTradeApplication(kind, id)).data?.documents;
          if (!checklist?.length) throw new Error(t('messages.trade.documentsNotSaved'));
          await check.mutateAsync({ kind, id, ...documents.prepare(checklist).request });
        } catch (error) {
          toast.warning(
            t('messages.trade.registeredDocumentsFailed', { reason: errorMessage(error) }),
          );
          onClose();
          return;
        }
      }
      toast.success(t('messages.trade.registered'));
      onClose();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const write = async (
    stored: TradeApplicationDetail,
    { body, files, documents, staff }: ApplicationChanges,
  ) => {
    const key = { kind, id: stored.srvcAplyId } as const;
    const receiving =
      !!stored.availableActions?.includes('RECEIVE') || stored.srvcPrcsSttsCd === 'RCPT';
    let wrote = false;
    try {
      if (Object.keys(body).length > 0 || files.length > 0) {
        let request = body;
        if (files.length) {
          const group = await upload.mutateAsync({
            kind,
            files,
            fileUnqId: stored.esntlDcmntScnFile,
          });
          request = { ...body, scanFileId: group.fileUnqId };
        }
        await save.mutateAsync({ ...key, body: request });
        wrote = true;
      }
      // Receiving comes first: only the officer in charge records the documents.
      if (documents.changed && !receiving) {
        await check.mutateAsync({ ...key, ...documents.request });
        wrote = true;
      }
      if (staff) {
        await (receiving ? receive : change).mutateAsync({ ...key, tkcgEmpNo: staff.no });
        wrote = true;
      }
      if (documents.changed && receiving) await check.mutateAsync({ ...key, ...documents.request });
      toast.success(t('messages.trade.saved'));
      onClose();
    } catch (error) {
      const message = errorMessage(error);
      toast.error(wrote ? t('messages.trade.partlySaved', { reason: message }) : message);
      // Reopening reads what was stored, so a retry does not repeat it.
      if (wrote) onClose();
    }
  };

  const discontinue = (id: string, reason: string) =>
    cancel
      .mutateAsync({ kind, id, reason })
      .then(() => {
        toast.success(t('messages.trade.saved'));
        onClose();
      })
      .catch((error: unknown) => toast.error(errorMessage(error)));

  return { saving, register, write, discontinue };
}
