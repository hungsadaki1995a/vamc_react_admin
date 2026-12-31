import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import ActionButton from '@/components/common/actions/ActionButton';
import StatusBadge from '@/components/common/badge/StatusBadge';
import AppDatePicker from '@/components/inputs/AppDatePicker';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import type { BrokerageContract, ContractKind } from '@/api/trade/brokerage-contract-api';
import { tradeProcessCode } from '@/api/trade/trade-api';
import type { ContractApprovalHistory } from '@/api/trade/trade-contract-api';
import { parseMoney } from '@/features/npl/npl-management/npl-utils';
import AnnexFeeFields from './AnnexFeeFields';
import { Field, PickInput } from './ApplicationFields';
import { dmyText, moneyText, typedMoneyText } from './application-display';
import { SubTitle } from './BrokerageContractParts';
import {
  approvalRoundText,
  approvalRounds,
  bc,
  documentState,
  draftingRoundText,
  taggedRounds,
} from './brokerage-contract-display';
import ExecutedCopyRows from './ExecutedCopyRows';
import {
  anyDate,
  annexPeriod,
  annexState,
  discontinuationText,
  estimatedSaleFee,
  isExpired,
  isTerminationApproved,
  rejectionText,
  saleFeeDeadline,
} from './sale-contract-display';
import type { AnyContract } from './sale-contract-display';
import { AnnexTable, Note, RejectionRow, SaleContractFileField } from './SaleContractParts';
import SignDocumentRow from './SignDocumentRow';
import { useExecutedCopy } from './use-executed-copy';
import type { ContractAnnex } from './use-sale-contract';
import type { AnnexFormState, SaleResultFormState, TerminationFormState } from './use-sale-edit';
import form from './application-form.module.scss';
import parts from './application-parts.module.scss';
import styles from './brokerage-contract.module.scss';

// Sections of Edit Brokerage Contract after the draft step: annex and sale result of a sale contract (design
// 5029:179090), termination confirmation of a sale or purchase contract (5029:180531, 5029:171446).

/**
 * The extension annex being prepared or signed: its terms, approval and signed copy. A completed one only keeps
 * its signed copy, which can be replaced. Mount one per annex: the copy rows start from what it holds.
 */
export function AnnexEditSection({
  number,
  detail: d,
  annexes,
  target,
  annexForm,
  editable,
  canUpload,
  onPickApprover,
  onPreview,
}: {
  number: number;
  detail: BrokerageContract;
  annexes: ContractAnnex[];
  target: ContractAnnex;
  annexForm: AnnexFormState;
  editable: boolean;
  /** The signed-in employee may register the signed annex. */
  canUpload: boolean;
  onPickApprover: () => void;
  onPreview: (url: string) => void;
}) {
  const { t } = useTranslation();
  const annex = target.detail;
  const state = annexState(annex);
  const completed = state === 'COMPLETED';
  const approved = completed || state === 'APPROVED' || state === 'AWAITING_SIGNATURE';
  const copy = useExecutedCopy('sale', annex);
  const values = completed ? null : annexForm.values;
  const currency = annex.crncCd || d.crncCd || 'VND';
  const rounds = approvalRounds(target.histories, tradeProcessCode('sale', 'ANX'));
  const staff = annex.tkcgEmpNm || d.tkcgEmpNm;
  const approver = values ? values.fee.approver?.empNm : annex.atrzEmpNm;
  const waiting = approved ? undefined : bc('annex.enterAfterApproval');

  return (
    <section>
      <SubTitle number={number} title={bc('annex.title')}>
        <ActionButton
          intent="secondary"
          appearance="outlined"
          disabled={!canUpload}
          loading={copy.pending}
          onClick={copy.submit}
        >
          {bc('actions.UPLOAD_EXECUTED_COPY')}
        </ActionButton>
      </SubTitle>
      {state === 'IN_APPROVAL' && <Note icon="locked">{bc('draft.locked')}</Note>}
      <AnnexTable annexes={annexes} onPreview={onPreview} />

      {values && (
        <>
          <div className={form.table}>
            <div className={form.row}>
              <Field label={bc('salePrice')} required error={annexForm.errors.price}>
                <div className={styles.pickRow}>
                  <TextInput
                    aria-label={bc('salePrice')}
                    inputMode="numeric"
                    disabled={!editable}
                    status={annexForm.errors.price ? 'error' : undefined}
                    value={typedMoneyText(values.price, currency)}
                    onChange={(e) =>
                      annexForm.change({
                        ...values,
                        price: parseMoney(e.target.value, currency).slice(0, 18),
                      })
                    }
                  />
                  <span>{currency}</span>
                  <span className={styles.faint}>
                    {bc('annex.previousPrice', {
                      amount: moneyText(annex.bfrPrpPrc ?? d.prpPrc, currency),
                    })}
                  </span>
                </div>
              </Field>
            </div>
            <div className={form.row}>
              <Field label={bc('annex.period')}>
                <div className={styles.inline}>
                  <div className={`${styles.readonlyBox} ${styles.periodBox}`}>
                    {annexPeriod(annex)}
                  </div>
                  <span className={styles.faint}>
                    {bc('annex.previousPeriod', {
                      period: `${dmyText(d.ctrtBgngDmy)} ~ ${anyDate(annex.bfrCtrtEndDmy || d.ctrtEndDmy)}`,
                    })}
                  </span>
                </div>
              </Field>
            </div>
          </div>

          <section className={styles.subGroup}>
            <h4>{bc('annex.feeTerms')}</h4>
            <AnnexFeeFields
              annex={annexForm.source ?? annex}
              value={values.fee}
              errors={annexForm.errors}
              disabled={!editable}
              onChange={(fee) => annexForm.change({ ...values, fee })}
            />
          </section>
        </>
      )}

      <section className={styles.subGroup}>
        <h4>{bc('approval.title')}</h4>
        <div className={form.table}>
          <div className={form.row}>
            <Field label={bc('approver')} required error={annexForm.errors.approver}>
              <PickInput
                label={bc('approver')}
                value={approver}
                placeholder={bc('approval.selectApprover')}
                disabled={!editable}
                invalid={!!annexForm.errors.approver}
                clearLabel={t('trade.common.clear')}
                onOpen={onPickApprover}
                onClear={
                  values
                    ? () => annexForm.change({ ...values, fee: { ...values.fee, approver: null } })
                    : undefined
                }
              />
            </Field>
          </div>
          <div className={form.row}>
            <Field label={bc('approval.history')}>
              {rounds.length === 0 && !approved
                ? draftingRoundText(staff)
                : rounds.length === 0
                  ? '-'
                  : rounds.map((item, index) => (
                      <div key={item.atrzHstryId}>
                        {approvalRoundText(item, index, staff, false)}
                      </div>
                    ))}
            </Field>
          </div>
          <SignDocumentRow
            kind="sale"
            id={annex.srvcCtrtCd}
            stored={annex.draftDocument}
            canUpload={!!annex.availableActions?.includes('UPLOAD_DRAFT_DOCUMENT')}
            onPreview={onPreview}
          />
          <ExecutedCopyRows
            kind="sale"
            process="ANX"
            copy={copy}
            disabled={!canUpload}
            chooseText={bc('annex.uploadFile')}
            filePlaceholder={waiting}
            signatoryPlaceholder={waiting}
            datePlaceholder={waiting}
            onPreview={onPreview}
          />
        </div>
      </section>
    </section>
  );
}

/** Without an annex in the works: the ones already executed, and [Extension Annex] when one can start. */
export function AnnexStartSection({
  number,
  annexes,
  badge,
  canCreate,
  creating,
  onCreate,
  onPreview,
}: {
  number: number;
  annexes: ContractAnnex[];
  badge?: ReactNode;
  canCreate: boolean;
  creating: boolean;
  onCreate: () => void;
  onPreview: (url: string) => void;
}) {
  return (
    <section>
      <SubTitle number={number} title={bc('annex.title')} badge={badge}>
        {canCreate && (
          <ActionButton
            intent="secondary"
            appearance="outlined"
            loading={creating}
            onClick={onCreate}
          >
            {bc('documents.EXTENSION_ANNEX')}
          </ActionButton>
        )}
      </SubTitle>
      {annexes.length > 0 && <AnnexTable annexes={annexes} onPreview={onPreview} />}
    </section>
  );
}

/** Sale Result: entered and registered in step 2; afterwards only the buyer and the sale contract change. */
export function SaleResultSection({
  number,
  detail: d,
  resultForm,
  registered,
  editable,
  canRegister,
  registering,
  onRegister,
  onPreview,
}: {
  number: number;
  detail: BrokerageContract;
  resultForm: SaleResultFormState;
  /** Step 3: the price and date are fixed. */
  registered: boolean;
  editable: boolean;
  canRegister: boolean;
  registering: boolean;
  onRegister: () => void;
  onPreview: (url: string) => void;
}) {
  const { values, errors, change } = resultForm;
  const result = d.saleResult;
  const currency = d.crncCd || 'VND';
  const notFixed = d.feeTerms?.feeYn === 'Y' && d.feeTerms.feeUnfxYn === 'Y';
  const box = (content: ReactNode, width = '') => (
    <div className={`${styles.readonlyBox} ${width}`}>{content}</div>
  );
  // Calculated from what is being typed: white like the inputs next to it (design 5029:179090).
  const calculated = (content: ReactNode, width = '') => (
    <div className={`${editable ? styles.fileBox : styles.readonlyBox} ${width}`}>{content}</div>
  );

  return (
    <section>
      <SubTitle number={number} title={bc('saleResult.title')}>
        {canRegister && (
          <ActionButton
            intent="secondary"
            appearance="outlined"
            loading={registering}
            onClick={onRegister}
          >
            {bc('actions.REGISTER_SALE_RESULT')}
          </ActionButton>
        )}
      </SubTitle>
      {registered && result?.registeredAt && (
        <Note icon="done">
          {bc('saleResult.registeredNote', { date: anyDate(result.registeredAt) })}
        </Note>
      )}
      <div className={form.table}>
        <div className={form.row}>
          <Field label={bc('finalPrice')} required={!registered} error={errors.price}>
            {registered ? (
              box(moneyText(result?.rltrPrc, d.crncCd))
            ) : (
              <TextInput
                aria-label={bc('finalPrice')}
                inputMode="numeric"
                placeholder="-"
                disabled={!editable}
                status={errors.price ? 'error' : undefined}
                value={typedMoneyText(values.price, currency)}
                onChange={(e) =>
                  change({ price: parseMoney(e.target.value, currency).slice(0, 18) })
                }
              />
            )}
          </Field>
          <Field label={bc('saleResult.contractDate')} required={!registered} error={errors.date}>
            {registered ? (
              box(anyDate(result?.trdCnclsDt), styles.date)
            ) : (
              <AppDatePicker
                className={styles.date}
                aria-label={bc('saleResult.contractDate')}
                format="DD-MM-YYYY"
                placeholder="DD-MM-YYYY"
                disabled={!editable}
                status={errors.date ? 'error' : undefined}
                value={values.date ? dayjs(values.date) : null}
                disabledDate={(value) => value.isAfter(dayjs(), 'day')}
                onChange={(value) => change({ date: value ? value.format('YYYY-MM-DD') : '' })}
              />
            )}
          </Field>
        </div>
        {!registered && notFixed && (
          <div className={form.row}>
            <Field label={bc('saleResult.feeCalculation')}>
              {calculated(moneyText(estimatedSaleFee(d, values.price), currency))}
            </Field>
            <Field label={bc('payment.deadline')}>
              {calculated(saleFeeDeadline(d, values.date), styles.date)}
            </Field>
          </div>
        )}
        <div className={form.row}>
          <Field label={bc('saleResult.buyer')}>
            {editable ? (
              <TextInput
                aria-label={bc('saleResult.buyer')}
                maxLength={200}
                placeholder="-"
                value={values.buyer}
                onChange={(e) => change({ buyer: e.target.value })}
              />
            ) : (
              box(values.buyer || '-')
            )}
          </Field>
          <SaleContractFileField
            detail={d}
            resultForm={resultForm}
            editable={editable}
            inputLike={editable}
            onPreview={onPreview}
          />
        </div>
      </div>
    </section>
  );
}

/** Draft Termination Confirmation: reason, end date (sale) and approver, locked once sent for approval. */
export function TerminationDraftSection({
  kind,
  number,
  detail: d,
  histories,
  terminationForm,
  editable,
  onPickApprover,
  onPreview,
}: {
  kind: ContractKind;
  number: number;
  detail: AnyContract;
  histories: ContractApprovalHistory[];
  terminationForm: TerminationFormState;
  editable: boolean;
  onPickApprover: () => void;
  onPreview: () => void;
}) {
  const { t } = useTranslation();
  const { values, errors, change } = terminationForm;
  const end = d.termination;
  const discontinued = d.progressLabelCd === 'DISCONTINUED';
  const expired = isExpired(d);
  const inApproval = end?.docStatusCd === 'IN_APPROVAL';
  const sale = kind === 'sale';
  const rounds = approvalRounds(histories, tradeProcessCode(kind, 'END'));
  // The state is a badge after each line (design 5029:171446).
  const history = () =>
    taggedRounds(rounds, d.tkcgEmpNm, {
      approver: end?.atrzEmpNm,
      state: (end?.docStatusCd || 'NOT_STARTED') === 'NOT_STARTED' ? 'NOT_STARTED' : 'IN_PROGRESS',
    }).map((line) => {
      const state = documentState(line.state)!;
      return (
        <div key={line.key} className={styles.inline}>
          <span>{line.text}</span>
          <StatusBadge color={state.color}>{state.text}</StatusBadge>
        </div>
      );
    });
  // Expired and Early Termination follow from the contract's state; Fulfilled is the one to choose.
  const reasons = [
    ((!discontinued && !expired && end?.fulfilledAllowed !== false) || values.reason === 'CMPL') &&
      'CMPL',
    (expired || values.reason === 'EXPR') && 'EXPR',
    (discontinued || values.reason === 'CNCL') && 'CNCL',
  ].filter((code): code is string => !!code);

  return (
    <section>
      <SubTitle number={number} title={bc('termination.draftTitle')}>
        <ActionButton intent="quaternary" appearance="outlined" onClick={onPreview}>
          {t('trade.common.preview')}
        </ActionButton>
      </SubTitle>
      {inApproval && <Note icon="locked">{bc('draft.locked')}</Note>}
      <div className={form.table}>
        {terminationForm.documentNoMissing && (
          <div className={form.row}>
            <Field label={bc('documentNo')} required error={errors.docNo}>
              <TextInput
                aria-label={bc('documentNo')}
                maxLength={50}
                disabled={!editable}
                status={errors.docNo ? 'error' : undefined}
                value={values.docNo}
                onChange={(e) => change({ docNo: e.target.value })}
              />
            </Field>
          </div>
        )}
        <div className={form.row}>
          <Field label={bc('termination.reason')} required error={errors.reason}>
            <AppSelect<string>
              className={styles.wideSelect}
              aria-label={bc('termination.reason')}
              placeholder={bc('termination.selectReason')}
              disabled={!editable || discontinued || expired}
              status={errors.reason ? 'error' : undefined}
              value={values.reason || undefined}
              options={reasons.map((code) => ({
                value: code,
                label: bc(`termination.reasons.${code}`),
              }))}
              onChange={(reason) => change({ reason })}
            />
          </Field>
        </div>
        {/* Sale only: the server asks for it before the approval request. */}
        {sale && (
          <div className={form.row}>
            <Field label={bc('termination.endDate')} required error={errors.endDate}>
              <AppDatePicker
                className={styles.date}
                aria-label={bc('termination.endDate')}
                format="DD-MM-YYYY"
                placeholder="DD-MM-YYYY"
                disabled={!editable}
                status={errors.endDate ? 'error' : undefined}
                value={values.endDate ? dayjs(values.endDate) : null}
                onChange={(value) => change({ endDate: value ? value.format('YYYY-MM-DD') : '' })}
              />
            </Field>
          </div>
        )}
        {discontinued && (
          <div className={form.row}>
            <Field label={bc('discontinue.reason')}>
              <div className={parts.pre}>{discontinuationText(d)}</div>
            </Field>
          </div>
        )}
        <div className={form.row}>
          <Field label={bc('approver')} required error={errors.approver}>
            <PickInput
              label={bc('approver')}
              value={values.approver?.empNm}
              placeholder={bc('approval.selectApprover')}
              disabled={!editable}
              invalid={!!errors.approver}
              clearLabel={t('trade.common.clear')}
              onOpen={onPickApprover}
              onClear={() => change({ approver: null })}
            />
          </Field>
        </div>
        <div className={form.row}>
          <Field label={bc('approval.history')}>{history()}</Field>
        </div>
        <RejectionRow text={rejectionText(rounds)} />
      </div>
    </section>
  );
}

/** Final Termination Confirmation: the signed copy, once the draft is approved. */
export function TerminationFinalSection({
  kind,
  number,
  detail: d,
  canUpload,
  onPreview,
}: {
  kind: ContractKind;
  number: number;
  detail: AnyContract;
  canUpload: boolean;
  onPreview: (url: string) => void;
}) {
  const end = d.termination;
  const approved = isTerminationApproved(d);
  const copy = useExecutedCopy(
    kind,
    {
      srvcCtrtCd: d.srvcCtrtCd,
      executedCopy: end?.executedCopy,
      sgntrEmpNo: end?.sgntrEmpNo,
      sgntrEmpNm: end?.sgntrEmpNm,
      sgnAprvDt: end?.sgnAprvDt,
    },
    true,
  );

  return (
    <section>
      <SubTitle number={number} title={bc('termination.finalTitle')}>
        {approved && (
          <ActionButton
            intent="quaternary"
            appearance="outlined"
            disabled={!canUpload}
            loading={copy.pending}
            onClick={copy.submit}
          >
            {bc('actions.UPLOAD_EXECUTED_COPY')}
          </ActionButton>
        )}
      </SubTitle>
      <div className={form.table}>
        {approved ? (
          <>
            <SignDocumentRow
              kind={kind}
              id={d.srvcCtrtCd}
              stored={end?.draftDocument}
              canUpload={!!d.availableActions?.includes('UPLOAD_TERMINATION_DRAFT')}
              termination
              onPreview={onPreview}
            />
            <ExecutedCopyRows
              kind={kind}
              process="END"
              copy={copy}
              disabled={!canUpload}
              onPreview={onPreview}
            />
          </>
        ) : (
          <div className={form.row}>
            <Field label={bc('final.executedCopy')}>
              <span className={styles.faint}>{bc('final.enterAfterDraft')}</span>
            </Field>
          </div>
        )}
      </div>
    </section>
  );
}
