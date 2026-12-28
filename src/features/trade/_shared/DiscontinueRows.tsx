import ActionButton from '@/components/common/actions/ActionButton';
import type { BrokerageContract, BrokerageKind } from '@/api/trade/brokerage-contract-api';
import { Field, LimitedTextArea } from './ApplicationFields';
import { ContractBadges } from './BrokerageContractParts';
import { bc } from './brokerage-contract-display';
import { REASON_MAX } from './brokerage-contract-form';
import type { Discontinuation } from './use-discontinuation';
import form from './application-form.module.scss';
import parts from './application-parts.module.scss';
import styles from './brokerage-contract.module.scss';

/** "Progress Status" of Edit with [Discontinue Contract], the reason being typed or the one stored. */
export default function DiscontinueRows({
  kind,
  detail: d,
  allowed,
  discontinuation,
}: {
  kind: BrokerageKind;
  detail: BrokerageContract;
  /** The signed-in employee may discontinue the contract now. */
  allowed: boolean;
  discontinuation: Discontinuation;
}) {
  const { open, reason, error, toggle, change } = discontinuation;
  return (
    <div className={form.table}>
      <div className={form.row}>
        <Field label={bc('progressStatus')}>
          <div className={styles.statusRow}>
            <span className={styles.badges}>
              <ContractBadges kind={kind} detail={d} />
            </span>
            {allowed && (
              <ActionButton
                intent={open ? 'secondary' : 'danger'}
                appearance="outlined"
                onClick={toggle}
              >
                {bc(open ? 'discontinue.cancel' : 'discontinue.button')}
              </ActionButton>
            )}
          </div>
        </Field>
      </div>
      {open && (
        <div className={form.row}>
          <Field label={bc('discontinue.reason')} required error={error}>
            <LimitedTextArea
              label={bc('discontinue.reason')}
              value={reason}
              max={REASON_MAX}
              rows={5}
              placeholder={bc('discontinue.placeholder')}
              invalid={!!error}
              onChange={change}
            />
          </Field>
        </div>
      )}
      {d.progressLabelCd === 'DISCONTINUED' && (
        <div className={form.row}>
          <Field label={bc('discontinue.reason')}>
            <div className={parts.pre}>{d.discontinuation?.reason || '-'}</div>
          </Field>
        </div>
      )}
    </div>
  );
}
