import { useNotify } from '@/hooks/use-notify';
import { errorMessage } from '@/utils/system-utils';
import { useDownloadContractFile } from './use-brokerage-contracts';
import { useOpenTradeFile } from './use-trade-application-actions';

/** Preview and download of the files attached to a contract (they need the bearer token). */
export function useContractFiles() {
  const { toast } = useNotify();
  const open = useOpenTradeFile();
  const download = useDownloadContractFile();
  return {
    preview: (url: string) =>
      open.mutate(url, { onError: (error) => toast.error(errorMessage(error)) }),
    download: (url: string, name: string) => download.mutate({ url, name }),
  };
}
