import { useRef } from 'react';
import ActionButton from '@/components/common/actions/ActionButton';
import { useNotify } from '@/hooks/use-notify';
import type { ContractKind } from '@/api/trade/brokerage-contract-api';
import type { TradeFile } from '@/api/trade/trade-api';
import { errorMessage } from '@/utils/system-utils';
import { Field } from './ApplicationFields';
import { bc } from './brokerage-contract-display';
import { useUploadSignDocument } from './use-brokerage-contracts';
import { COPY_EXTENSIONS, isAttachable } from './use-executed-copy';
import form from './application-form.module.scss';
import styles from './brokerage-contract.module.scss';

/**
 * The document the member downloads from My Page, signs and returns: one row of a `form.table`, stored as soon as a
 * file is chosen. The server offers it while the contract, annex or termination awaits the signature.
 */
export default function SignDocumentRow({
  kind,
  id,
  stored,
  canUpload,
  termination,
  onPreview,
}: {
  kind: ContractKind;
  id: string;
  stored?: TradeFile | null;
  canUpload: boolean;
  /** The termination record instead of the contract. */
  termination?: boolean;
  onPreview: (url: string) => void;
}) {
  const { toast } = useNotify();
  const upload = useUploadSignDocument();
  const input = useRef<HTMLInputElement>(null);

  if (!canUpload && !stored) return null;

  const choose = async (file?: File) => {
    if (!file) return;
    if (!isAttachable(file)) {
      toast.error(bc('errors.fileTypePopup'));
      return;
    }
    try {
      await upload.mutateAsync({ kind, id, file, termination });
      toast.success(bc('messages.signDocumentUploaded'));
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <div className={form.row}>
      <Field label={bc('final.signDocument')}>
        <div className={styles.pickRow}>
          <div className={styles.readonlyBox}>
            {stored?.previewUrl ? (
              <button
                type="button"
                className={styles.link}
                onClick={() => onPreview(stored.previewUrl!)}
              >
                {stored.fileNm}
              </button>
            ) : (
              stored?.fileNm || <span className={styles.faint}>-</span>
            )}
          </div>
          {canUpload && (
            <>
              <ActionButton
                intent="quaternary"
                appearance="outlined"
                loading={upload.isPending}
                onClick={() => input.current?.click()}
              >
                {bc('final.uploadSignDocument')}
              </ActionButton>
              <input
                ref={input}
                type="file"
                hidden
                accept={COPY_EXTENSIONS.map((extension) => `.${extension}`).join(',')}
                aria-label={bc('final.signDocument')}
                onChange={(e) => {
                  void choose(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </>
          )}
        </div>
        {canUpload && <span className={form.hint}>{bc('final.signDocumentHint')}</span>}
      </Field>
    </div>
  );
}
