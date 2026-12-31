import { keepPreviousData } from '@tanstack/react-query';
import { useApiAction, useApiDownload, useApiTask } from '@/hooks/use-api-action';
import { useApiQuery } from '@/hooks/use-api-query';
import { apiDownload } from '@/api/common/api-utils';
import type { PageQuery } from '@/api/common/api-utils';
import {
  confirmBrokerageFee,
  discontinueBrokerageContract,
  downloadBrokerageContractsExcel,
  getBrokerageContract,
  getBrokerageContractChanges,
  getBrokerageContractMember,
  getBrokerageContracts,
  requestBrokerageApproval,
  saveBrokerageContractDraft,
  uploadExecutedCopy,
  uploadSignDocument,
  uploadTerminationCopy,
  uploadTerminationSignDocument,
} from '@/api/trade/brokerage-contract-api';
import type {
  BrokerageContractSearch,
  BrokerageKind,
  ContractKind,
  ExecutedCopyRequest,
  SaveContractDraftRequest,
} from '@/api/trade/brokerage-contract-api';
import { uploadTradeFiles } from '@/api/trade/trade-file-api';

// Data hooks of the brokerage contract screens. Every write refetches the contract lists and details, the
// application lists (contract link) and the approval inbox.

const KEY = ['trade', 'contracts', 'brokerage'] as const;
const AFTER_WRITE = [['trade'], ['approval']];

interface Target {
  kind: ContractKind;
  id: string;
}

export const useBrokerageContracts = (
  kind: BrokerageKind,
  search: BrokerageContractSearch,
  page: PageQuery,
) =>
  useApiQuery(
    [...KEY, kind, 'list', search, page],
    () => getBrokerageContracts(kind, search, page),
    {
      placeholderData: keepPreviousData,
    },
  );

export const useDownloadBrokerageContractsExcel = (kind: BrokerageKind) =>
  useApiDownload((params: BrokerageContractSearch & Partial<PageQuery>) =>
    downloadBrokerageContractsExcel(kind, params),
  );

/** Skipped while `id` is empty. */
export const useBrokerageContract = (kind: BrokerageKind, id: string | null) =>
  useApiQuery([...KEY, kind, 'detail', id], () => getBrokerageContract(kind, id as string), {
    enabled: !!id,
  });

export const useBrokerageMember = (kind: ContractKind, id: string) =>
  useApiQuery([...KEY, kind, 'member', id], () => getBrokerageContractMember(kind, id));

export const useBrokerageChanges = (kind: ContractKind, id: string, page: number) =>
  useApiQuery(
    [...KEY, kind, 'changes', id, page],
    () => getBrokerageContractChanges(kind, id, page),
    { placeholderData: keepPreviousData },
  );

export const useSaveContractDraft = () =>
  useApiAction(
    ({ kind, id, body }: Target & { body: SaveContractDraftRequest }) =>
      saveBrokerageContractDraft(kind, id, body),
    { invalidate: AFTER_WRITE },
  );

export const useRequestBrokerageApproval = () =>
  useApiAction(
    ({ kind, id, target }: Target & { target: 'draft' | 'termination' }) =>
      requestBrokerageApproval(kind, id, target),
    { invalidate: AFTER_WRITE },
  );

/**
 * Uploads a newly chosen file, then registers the executed copy (without one the stored file is kept).
 * `termination`: the signed termination confirmation of a brokerage contract.
 */
export const useUploadExecutedCopy = () =>
  useApiTask(
    async ({
      kind,
      id,
      file,
      fileUnqId,
      termination,
      ...body
    }: Target &
      Omit<ExecutedCopyRequest, 'fileUnqId'> & {
        file: File | null;
        fileUnqId?: string;
        termination?: boolean;
      }) => {
      const group = file
        ? (await uploadTradeFiles(kind, 'contract', [file])).fileUnqId
        : fileUnqId!;
      const request = { ...body, fileUnqId: group };
      const response = termination
        ? await uploadTerminationCopy(kind, id, request)
        : await uploadExecutedCopy(kind, id, request);
      if (!response.success) throw new Error(response.message);
      return response;
    },
    { invalidate: AFTER_WRITE },
  );

/** Uploads the document the member signs; `termination`: the termination record. */
export const useUploadSignDocument = () =>
  useApiTask(
    async ({ kind, id, file, termination }: Target & { file: File; termination?: boolean }) => {
      const { fileUnqId } = await uploadTradeFiles(kind, 'contract', [file]);
      const response = await (termination ? uploadTerminationSignDocument : uploadSignDocument)(
        kind,
        id,
        fileUnqId,
      );
      if (!response.success) throw new Error(response.message);
      return response;
    },
    { invalidate: AFTER_WRITE },
  );

export const useDiscontinueContract = () =>
  useApiAction(
    ({ kind, id, reason }: Target & { reason: string }) =>
      discontinueBrokerageContract(kind, id, reason),
    { invalidate: AFTER_WRITE },
  );

export const useConfirmBrokerageFee = () =>
  useApiAction(
    ({ kind, id, feeId, paidDt }: Target & { feeId: string; paidDt?: string }) =>
      confirmBrokerageFee(kind, id, feeId, paidDt),
    { invalidate: AFTER_WRITE },
  );

/** [Download] of an attached file, saved under its own name. */
export const useDownloadContractFile = () =>
  useApiDownload(({ url, name }: { url: string; name: string }) => apiDownload(url, name));
