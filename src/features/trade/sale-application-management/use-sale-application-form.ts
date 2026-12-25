import { useApiQuery } from '@/hooks/use-api-query';
import { useApiTask } from '@/hooks/use-api-action';
import {
  changeTradeApplicationOfficer,
  checkTradeApplicationDocuments,
  createTradeApplication,
  getTradeApplication,
  receiptTradeApplication,
  updateTradeApplication,
} from '@/api/trade/trade-api';
import type { SaveTradeApplicationRequest, TradeApplicationDetail } from '@/api/trade/trade-api';
import { getNpl, getNplLot, getNplLotNpls } from '@/api/npl/npl-api';
import i18n from '@/lib/i18n';
import type { ApiResponse } from '@/lib/api/types';
import { AFTER_WRITE } from '../_shared/use-trade-applications';
import type { NplTarget } from '../_shared/TradeLookupPopups';
import {
  decideDocuments,
  linkedFromLot,
  linkedFromNpl,
  saleDocuments,
} from './sale-application-form';
import type { DocumentDecision, LinkedTarget } from './sale-application-form';

// Data hooks of the Register/Edit popup (VPA050102P01). One [Register] / [Save] is several server calls (application,
// receipt, document check, staff), so both report how far they got.

async function send<T>(request: Promise<ApiResponse<T>>): Promise<T | null> {
  const response = await request;
  if (!response.success) throw new Error(response.message || i18n.t('messages.api.requestFailed'));
  return response.data ?? null;
}

const checkDocuments = (id: string, { complete, missingNote, documents }: DocumentDecision) =>
  send(checkTradeApplicationDocuments('sale', id, complete, missingNote, documents));

/** NPL or LOT picked with [Link NPL], with the values the popup shows and validates. */
export function useLinkedTarget(target: NplTarget | null) {
  const key = target && (target.type === 'npl' ? target.bndCd : target.bndLotId);
  return useApiQuery<LinkedTarget>(
    ['trade', 'form', 'linked', target?.type, key],
    async () => {
      if (target?.type === 'lot') {
        const [lot, npls] = await Promise.all([
          getNplLot(target.bndLotId),
          getNplLotNpls(target.bndLotId),
        ]);
        return { ...lot, data: lot.data && linkedFromLot(lot.data, npls.data ?? []) };
      }
      const npl = await getNpl(target?.bndCd ?? '');
      return { ...npl, data: npl.data && linkedFromNpl(npl.data) };
    },
    { enabled: !!key, staleTime: 0 },
  );
}

export interface RegisterSaleVariables {
  body: SaveTradeApplicationRequest;
  received: ReadonlySet<string>;
  note: string;
}

export interface RegisterSaleResult {
  /** The application exists, but its document check was refused. */
  documentError?: unknown;
  documentsUnsaved: boolean;
}

/** Registers, then stores the document check: which documents are required is known only after registration. */
export function useRegisterSaleApplication() {
  return useApiTask(
    async ({ body, received, note }: RegisterSaleVariables): Promise<RegisterSaleResult> => {
      const created = await send(createTradeApplication('sale', body));
      if (received.size === 0 && !note.trim()) return { documentsUnsaved: false };
      try {
        const id = created?.srvcAplyId ?? '';
        const detail = await send(getTradeApplication('sale', id));
        const hasCollateral = !!detail?.npls?.some((npl) => npl.collaterals?.length);
        const documents = saleDocuments(detail?.documents, hasCollateral);
        const { decision, unsaved } = decideDocuments(documents, received, note);
        if (decision) await checkDocuments(id, decision);
        return { documentsUnsaved: unsaved };
      } catch (documentError) {
        return { documentError, documentsUnsaved: false };
      }
    },
    { invalidate: AFTER_WRITE },
  );
}

export interface EditSaleVariables {
  id: string;
  /** Changed fields only. */
  body: SaveTradeApplicationRequest;
  documents: DocumentDecision | null;
  /** New staff in charge; `receive` while the application has not been received yet. */
  staff: { empNo: string; receive: boolean; isMe: boolean } | null;
}

export interface EditSaleResult {
  /** Set when a later call failed after an earlier one was stored. */
  error?: unknown;
  /** Stored state after such a partial save. */
  detail?: TradeApplicationDetail;
}

export function useEditSaleApplication() {
  return useApiTask(
    async ({ id, body, documents, staff }: EditSaleVariables): Promise<EditSaleResult> => {
      const assign =
        staff &&
        (() =>
          send(
            staff.receive
              ? receiptTradeApplication('sale', id, staff.empNo)
              : changeTradeApplicationOfficer('sale', id, staff.empNo),
          ));
      // Only the staff in charge may check documents: take the application over first, hand it over last.
      const assignFirst = !!staff && (staff.receive || staff.isMe);
      const calls = [
        assignFirst && assign,
        Object.keys(body).length > 0 && (() => send(updateTradeApplication('sale', id, body))),
        documents && (() => checkDocuments(id, documents)),
        !assignFirst && assign,
      ].filter((call) => !!call);
      let stored = 0;
      try {
        for (const call of calls) {
          // Order matters and each call depends on the state left by the one before.
          await call();
          stored += 1;
        }
        return {};
      } catch (error) {
        if (stored === 0) throw error;
        return { error, detail: (await send(getTradeApplication('sale', id))) ?? undefined };
      }
    },
    { invalidate: AFTER_WRITE },
  );
}
