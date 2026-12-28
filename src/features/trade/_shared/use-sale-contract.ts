import { useApiAction, useApiTask } from '@/hooks/use-api-action';
import { useApiQuery } from '@/hooks/use-api-query';
import {
  createExtensionAnnex,
  getBrokerageContract,
  registerSaleResult,
  saveSaleResult,
  saveTermination,
} from '@/api/trade/brokerage-contract-api';
import type { BrokerageContract, TerminationRequest } from '@/api/trade/brokerage-contract-api';
import { TRADE_CONTRACT_KIND } from '@/api/trade/trade-api';
import { getContractApprovalHistories } from '@/api/trade/trade-contract-api';
import type { ContractApprovalHistory } from '@/api/trade/trade-contract-api';
import { uploadTradeFiles } from '@/api/trade/trade-file-api';

// Data hooks of the sale brokerage steps 2–4: extension annexes, sale result, termination confirmation.

const AFTER_WRITE = [['trade'], ['approval']];

export interface ContractAnnex {
  detail: BrokerageContract;
  histories: ContractApprovalHistory[];
}

/** An extension annex is a contract of its own: its code is listed on the contract it extends. */
const annexIds = (d: BrokerageContract) =>
  (d.annexes ?? [])
    .filter((row) => row.ctrtSttsCd !== 'CNCLN' && (!row.anxPrpsCd || row.anxPrpsCd === 'EXTN'))
    .map((row) => row.srvcCtrtCd);

/** The extension annexes of a sale contract, oldest first, each with its approval rounds. */
export function useContractAnnexes(d: BrokerageContract) {
  const ids = annexIds(d);
  const query = useApiQuery<ContractAnnex[]>(
    ['trade', 'contracts', 'brokerage', 'sale', 'annexes', d.srvcCtrtCd, ids],
    async () => {
      const responses = await Promise.all(
        ids.map((id) =>
          Promise.all([
            getBrokerageContract('sale', id),
            getContractApprovalHistories(TRADE_CONTRACT_KIND.sale, id),
          ]),
        ),
      );
      const failed = responses.flat().find((response) => !response.success || !response.data);
      if (failed) return { success: false, message: failed.message, data: null };
      return {
        success: true,
        message: '',
        data: responses.map(([detail, histories]) => ({
          detail: detail.data!,
          histories: histories.data!,
        })),
      };
    },
    { enabled: ids.length > 0 },
  );
  return {
    annexes: query.data ?? [],
    loading: ids.length > 0 && query.isFetching && !query.data,
    failed: query.isError,
  };
}

export interface SaleResultInput {
  id: string;
  price?: number;
  /** yyyy-MM-dd */
  date?: string;
  buyer: string;
  /** A newly chosen sale contract; without one the stored file group is kept. */
  file: File | null;
  fileUnqId?: string;
}

const useSaleResult = (send: typeof saveSaleResult) =>
  useApiTask(
    async ({ id, price, date, buyer, file, fileUnqId }: SaleResultInput) => {
      const group = file
        ? (await uploadTradeFiles('sale', 'contract', [file])).fileUnqId
        : fileUnqId;
      const response = await send(id, {
        rltrPrc: price,
        trdCnclsDt: date,
        buyerNm: buyer.trim() || undefined,
        trdCtrtFileUnqId: group,
      });
      if (!response.success) throw new Error(response.message);
      return response;
    },
    { invalidate: AFTER_WRITE },
  );

/** [Save]: stores the values, changes no status. */
export const useSaveSaleResult = () => useSaleResult(saveSaleResult);

/** [Register Sale Result]: Sale Completed. */
export const useRegisterSaleResult = () => useSaleResult(registerSaleResult);

export const useCreateExtensionAnnex = () =>
  useApiAction(({ id }: { id: string }) => createExtensionAnnex(id), { invalidate: AFTER_WRITE });

export const useSaveTermination = () =>
  useApiAction(
    ({ id, body }: { id: string; body: TerminationRequest }) => saveTermination(id, body),
    { invalidate: AFTER_WRITE },
  );
