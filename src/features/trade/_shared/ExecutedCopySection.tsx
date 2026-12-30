import ActionButton from '@/components/common/actions/ActionButton';
import type { BrokerageContract, ContractKind } from '@/api/trade/brokerage-contract-api';
import { SubTitle } from './BrokerageContractParts';
import { bc } from './brokerage-contract-display';
import ExecutedCopyRows from './ExecutedCopyRows';
import SignDocumentRow from './SignDocumentRow';
import { useExecutedCopy } from './use-executed-copy';
import type { ExecutedCopySource } from './use-executed-copy';
import form from './application-form.module.scss';
import styles from './brokerage-contract.module.scss';

/**
 * Final Contract (Wet-ink Approval) of Edit: the signed copy, who signed it and when. [Upload Executed Copy] stores
 * it on its own, apart from [Save].
 */
export default function ExecutedCopySection({
  kind,
  detail,
  number,
  disabled,
  note,
  filePlaceholder,
  signatoryPlaceholder,
  onPreview,
}: {
  kind: ContractKind;
  detail: ExecutedCopySource & Pick<BrokerageContract, 'draftDocument' | 'availableActions'>;
  number: number;
  /** Shown but not usable yet (before the draft is approved), with `note` saying why. */
  disabled?: boolean;
  note?: string;
  filePlaceholder?: string;
  signatoryPlaceholder?: string;
  onPreview: (url: string) => void;
}) {
  const copy = useExecutedCopy(kind, detail);

  return (
    <section>
      <SubTitle number={number} title={bc('final.title')}>
        <ActionButton
          intent="quaternary"
          appearance="outlined"
          loading={copy.pending}
          disabled={disabled}
          onClick={copy.submit}
        >
          {bc('actions.UPLOAD_EXECUTED_COPY')}
        </ActionButton>
      </SubTitle>
      {note && <div className={styles.lockNote}>{note}</div>}
      <div className={form.table}>
        <SignDocumentRow
          kind={kind}
          id={detail.srvcCtrtCd}
          stored={detail.draftDocument}
          canUpload={!!detail.availableActions?.includes('UPLOAD_DRAFT_DOCUMENT')}
          onPreview={onPreview}
        />
        <ExecutedCopyRows
          kind={kind}
          copy={copy}
          disabled={disabled}
          filePlaceholder={filePlaceholder}
          signatoryPlaceholder={signatoryPlaceholder}
          onPreview={onPreview}
        />
      </div>
    </section>
  );
}
