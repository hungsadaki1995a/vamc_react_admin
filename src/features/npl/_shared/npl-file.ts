import type { TradeFile } from '@/api/trade/trade-api';

/** One file row: stored on the server, or picked in the popup and not saved yet. */
export interface NplFile {
  key: string;
  name: string;
  saved?: TradeFile;
  local?: File;
}

export const toSavedFile = (file: TradeFile): NplFile => ({
  key: `${file.fileUnqId}-${file.fileSeq ?? 0}`,
  name: file.fileNm ?? '-',
  saved: file,
});

let localSeq = 0;

export const toLocalFile = (file: File): NplFile => ({
  key: `local-${++localSeq}`,
  name: file.name,
  local: file,
});

/** Previews (new tab) or saves a picked file from the browser memory. */
export function openLocalFile(file: File, save: boolean) {
  const url = window.URL.createObjectURL(file);
  if (save) {
    const link = document.createElement('a');
    link.href = url;
    link.download = file.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
  } else {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
  // The new tab needs the URL while it loads.
  window.setTimeout(() => window.URL.revokeObjectURL(url), 60_000);
}
