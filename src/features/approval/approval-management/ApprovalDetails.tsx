import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import ActionButton from '@/components/common/actions/ActionButton';
import type { ApprovalDetail } from '@/api/common/approval-api';
import type { ContractTermination } from '@/api/trade/brokerage-contract-api';
import type { TradeApplicationDetail, TradeAppKind } from '@/api/trade/trade-api';
import { useMemberDetail } from '@/features/member/member-list/use-members';
import { useCollateralAsset } from '@/features/npl/collateral-asset-management/use-collateral-assets';
import { useNpl } from '@/features/npl/npl-management/use-npls';
import { memberTypeText, moneyText } from '@/features/trade/_shared/application-display';
import { contractTypeText } from '@/features/trade/_shared/brokerage-contract-display';
import { feeText } from '@/features/trade/_shared/brokerage-contract-form';
import {
  useBrokerageContract,
  useDownloadContractFile,
} from '@/features/trade/_shared/use-brokerage-contracts';
import { useTradeApplication } from '@/features/trade/_shared/use-trade-applications';
import { typeText } from '@/features/trade/consulting-application-management/consulting-display';
import { useConsultingContract } from '@/features/trade/consulting-contract-management/use-consulting-contracts';
import { maskPersonName } from '@/features/trade/sale-application-management/sale-application-utils';
import { useAuction } from '@/features/auction/auction-management/use-auctions';
import type { ApprovalView } from './ApprovalTargetViewer';
import { dateTimeText } from './approval-documents';
import InfoGrid from '../_shared/InfoGrid';
import type { InfoCell } from '../_shared/InfoGrid';
import type { ApprovalListItem } from './use-approval-list';
import styles from './approval-popup.module.scss';

// "Approval Details" of the approval popups (VPA020200P01 / VPA020400P01): the rows and the result notice of each
// approval document. A value the server does not return shows `-`.

interface DetailProps {
  row: ApprovalListItem;
  session?: ApprovalDetail;
  onView: (view: ApprovalView) => void;
  /** Hidden while the rejection reason is being typed. */
  showNotice: boolean;
}

const useField = () => {
  const { t } = useTranslation();
  return (key: string) => t(`approval.management.fields.${key}` as never) as unknown as string;
};

function Section({
  cells,
  notice,
  showNotice,
}: {
  cells: InfoCell[];
  notice: string;
  showNotice: boolean;
}) {
  const { t } = useTranslation();
  return (
    <>
      <InfoGrid cells={cells} />
      {showNotice && (
        <p className={styles.notice}>
          {t(`approval.management.notices.${notice}` as never) as unknown as string}
        </p>
      )}
    </>
  );
}

function CodeLink({ code, onClick }: { code?: string; onClick: () => void }) {
  if (!code) return '-';
  return (
    <button type="button" className={styles.link} onClick={onClick}>
      {code}
    </button>
  );
}

function ViewDocument({
  name,
  onView,
  loading,
  disabled,
}: {
  name: ReactNode;
  onView: () => void;
  loading?: boolean;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <span className={styles.document}>
      {name}
      <ActionButton
        size="small"
        intent="quaternary"
        appearance="outlined"
        loading={loading}
        disabled={disabled}
        onClick={onView}
      >
        {t('approval.management.actions.view')}
      </ActionButton>
    </span>
  );
}

/** Comment of the request step: the reason, where the target keeps none. */
const requestComment = (session?: ApprovalDetail) =>
  session?.steps?.find((step) => step.stpNo === 1)?.comment;

function MemberDetails({ row, session, onView, showNotice }: DetailProps) {
  const { t } = useTranslation();
  const field = useField();
  const mbrNo = row.item.mbrNo ?? session?.target?.mbrNo ?? row.item.atrzTrgtId;
  const { data: member } = useMemberDetail(mbrNo);

  const restoration = row.document === 'memberRestoration';
  const approved = session?.atrzSttsCd === 'COMPLETED';
  const status = member?.basic?.mbrSttsNm ?? member?.mbrSttsNm ?? '-';
  const deleted = t('approval.management.deleted');
  // TODO(schema): the status before deletion is not sent, so it is known only while the member still has it.
  const change = restoration
    ? `${deleted} → ${approved ? status : '-'}`
    : `${approved ? '-' : status} → ${deleted}`;

  return (
    <Section
      notice={row.document}
      showNotice={showNotice}
      cells={[
        {
          label: field('type'),
          value: t(`approval.management.documents.${row.item.atrzProcCd}` as never),
        },
        {
          label: field('memberType'),
          value: memberTypeText(member?.basic?.mbrTypeCd ?? member?.mbrTypeCd),
        },
        {
          label: field('memberCode'),
          value: (
            <CodeLink
              code={mbrNo}
              onClick={() => onView({ type: 'member', id: mbrNo as string })}
            />
          ),
        },
        {
          label: field('memberName'),
          value: maskPersonName(member?.mbrNm ?? session?.target?.mbrNm),
        },
        { label: field('statusChange'), value: change },
        {
          // TODO(schema): a waiting deletion request carries no reason; the request step's comment stands in.
          label: field('deletionReason'),
          value: member?.deletion?.delRsn ?? requestComment(session),
        },
      ]}
    />
  );
}

function DeletionSection({
  row,
  code,
  reason,
  onView,
  showNotice,
}: Pick<DetailProps, 'row' | 'onView' | 'showNotice'> & { code?: string; reason?: string }) {
  const { t } = useTranslation();
  const field = useField();
  const type = row.document === 'nplDeletion' ? 'npl' : 'collateral';
  return (
    <Section
      notice="deletion"
      showNotice={showNotice}
      cells={[
        {
          label: field('approvalDocument'),
          value: t(`approval.management.shortDocuments.${row.document}`),
        },
        {
          label: field('targetCode'),
          value: <CodeLink code={code} onClick={() => onView({ type, id: code as string })} />,
        },
        { label: field('deletionReason'), value: reason, full: true },
      ]}
    />
  );
}

function NplDeletionDetails(props: DetailProps) {
  const code = props.row.item.atrzTrgtId;
  const { data } = useNpl(code ?? null);
  return (
    <DeletionSection
      {...props}
      code={code}
      reason={data?.deletionRequest?.reason ?? data?.delRsn ?? requestComment(props.session)}
    />
  );
}

function CollateralDeletionDetails(props: DetailProps) {
  const code = props.row.item.atrzTrgtId;
  const { data } = useCollateralAsset(code ?? null);
  return (
    <DeletionSection
      {...props}
      code={code}
      reason={data?.deletionRequest?.reason ?? data?.delRsn ?? requestComment(props.session)}
    />
  );
}

/** Outstanding principal of the application's LOT or NPLs; unknown when a part is missing or currencies differ. */
function applicationAmount(application?: TradeApplicationDetail): string {
  if (!application) return '-';
  const { lot, npls = [] } = application;
  if (lot?.prnBlncSum != null) return moneyText(lot.prnBlncSum, lot.crncCd);
  const [first] = npls;
  if (!first || npls.some((npl) => npl.prnBlnc == null || npl.crncCd !== first.crncCd)) return '-';
  return moneyText(
    npls.reduce((sum, npl) => sum + (npl.prnBlnc ?? 0), 0),
    first.crncCd,
  );
}

function ApplicationDetails({ row, session, onView, showNotice }: DetailProps) {
  const { t } = useTranslation();
  const field = useField();
  const kind = row.business as TradeAppKind;
  const id = row.item.srvcAplyId ?? session?.target?.srvcAplyId;
  const { data: application } = useTradeApplication(kind, id ?? null);

  const mbrNo = application?.mbrNo ?? session?.target?.mbrNo;
  const lot = application?.bndLotYn === 'Y' || !!application?.lot;
  const nplCodes = lot
    ? []
    : application?.npls?.length
      ? application.npls.flatMap((npl) => npl.bndCd ?? [])
      : [application?.bndCd ?? session?.target?.bndCd].flatMap((code) => code ?? []);

  const cells: InfoCell[] = [
    {
      label: field('applicationNo'),
      value: application?.srvcAplyNo ?? row.item.srvcAplyNo,
    },
    kind === 'consulting'
      ? {
          label: field('consultingType'),
          value: typeText(application?.cnsltTyCd, application?.cnsltTyNm),
        }
      : { label: field('type'), value: t(`approval.management.businessTypes.${row.business}`) },
    {
      label: field('applicantMemberCode'),
      value: (
        <CodeLink code={mbrNo} onClick={() => onView({ type: 'member', id: mbrNo as string })} />
      ),
    },
    {
      label: field('nplCode'),
      value: lot
        ? (application?.lot?.bndLotNo ?? application?.bndLotNm)
        : nplCodes.length > 0 && (
            <span className={styles.links}>
              {nplCodes.map((code) => (
                <CodeLink
                  key={code}
                  code={code}
                  onClick={() => onView({ type: 'npl', id: code })}
                />
              ))}
            </span>
          ),
    },
  ];
  if (kind === 'sale') {
    cells.push(
      { label: field('applicationAmount'), value: applicationAmount(application) },
      {
        label: field('askingPrice'),
        value: moneyText(application?.prpDsplPrc, application?.crncCd),
      },
    );
  }
  if (kind === 'purchase') {
    cells.push({
      label: field('desiredPurchasePrice'),
      value: moneyText(application?.prpDsplPrc, application?.crncCd),
      full: true,
    });
  }
  cells.push({
    label: field('approvalDocument'),
    full: true,
    value: (
      <ViewDocument
        name={t(`approval.management.shortDocuments.${row.document}`)}
        disabled={!id}
        onView={() => onView({ type: 'application', kind, id: id as string })}
      />
    ),
  });

  return <Section notice="application" showNotice={showNotice} cells={cells} />;
}

/** Key of `approval.management.notices` of a contract document. */
const contractNotice = (
  document: ApprovalListItem['document'],
  termination?: ContractTermination | null,
) =>
  document === 'extensionAnnex'
    ? 'extensionAnnex'
    : document === 'draftTermination'
      ? // Never signed: the approval closes the contract, no signature is asked for.
        termination?.finalBlockShown === false
        ? 'draftTerminationUnsigned'
        : 'draftTermination'
      : document === 'consultingReport'
        ? 'consultingReport'
        : 'draftContract';

function BrokerageContractDetails({ row, session, onView, showNotice }: DetailProps) {
  const { t } = useTranslation();
  const field = useField();
  const kind = row.business === 'purchase' ? 'purchase' : 'sale';
  const id = row.item.srvcCtrtCd ?? session?.target?.srvcCtrtCd;
  const { data: contract } = useBrokerageContract(kind, id ?? null);
  const mbrNo = contract?.mbrNo ?? session?.target?.mbrNo;

  const cells: InfoCell[] = [
    { label: field('contractNo'), value: contract?.srvcCtrtNo ?? row.item.srvcCtrtNo },
    {
      label: field('approvalDocument'),
      value: (
        <ViewDocument
          name={t(`approval.management.shortDocuments.${row.document}`)}
          disabled={!id}
          onView={() =>
            onView({
              type: 'contract',
              kind,
              id: id as string,
              termination: row.document === 'draftTermination',
            })
          }
        />
      ),
    },
    {
      label: field('memberCode'),
      value: (
        <CodeLink code={mbrNo} onClick={() => onView({ type: 'member', id: mbrNo as string })} />
      ),
    },
    {
      label: field('counterparty'),
      value: maskPersonName(contract?.mbrNm || contract?.companyNm || session?.target?.mbrNm),
    },
    { label: field('brokerageFee'), value: feeText(contract?.feeTerms), full: kind === 'purchase' },
  ];
  if (kind === 'sale') {
    cells.push({
      label: field('contractType'),
      value: contract ? contractTypeText(contract.ctrtSeCd) : '-',
    });
  }

  return (
    <Section
      notice={contractNotice(row.document, contract?.termination)}
      showNotice={showNotice}
      cells={cells}
    />
  );
}

function ConsultingContractDetails({ row, session, onView, showNotice }: DetailProps) {
  const { t } = useTranslation();
  const field = useField();
  const id = row.item.srvcCtrtCd ?? session?.target?.srvcCtrtCd;
  const { data: contract } = useConsultingContract(id ?? null);
  const download = useDownloadContractFile();
  const mbrNo = contract?.mbrNo ?? session?.target?.mbrNo;
  const report = row.document === 'consultingReport';
  const reportFiles = (contract?.reportFiles ?? []).filter((file) => file.downloadUrl);

  const fee = contract?.feeTerms
    ? feeText(contract.feeTerms)
    : moneyText(contract?.feeAmt, contract?.crncCd);

  return (
    <Section
      notice={contractNotice(row.document, contract?.termination)}
      showNotice={showNotice}
      cells={[
        { label: field('contractNo'), value: contract?.srvcCtrtNo ?? row.item.srvcCtrtNo },
        {
          label: field('approvalDocument'),
          value: (
            <ViewDocument
              name={t(`approval.management.shortDocuments.${row.document}`)}
              disabled={report ? reportFiles.length === 0 : !id}
              loading={download.isPending}
              // The report is a file: [View] downloads it.
              onView={() =>
                report
                  ? reportFiles.forEach((file) =>
                      download.mutate({
                        url: file.downloadUrl as string,
                        name: file.fileNm ?? 'consulting-report',
                      }),
                    )
                  : onView({
                      type: 'contract',
                      kind: 'consulting',
                      id: id as string,
                      termination: row.document === 'draftTermination',
                    })
              }
            />
          ),
        },
        {
          label: field('memberCode'),
          value: (
            <CodeLink
              code={mbrNo}
              onClick={() => onView({ type: 'member', id: mbrNo as string })}
            />
          ),
        },
        {
          label: field('counterparty'),
          value: maskPersonName(contract?.mbrNm || contract?.companyNm || session?.target?.mbrNm),
        },
        { label: field('consultingFee'), value: fee },
        {
          label: field('consultingType'),
          value: typeText(contract?.cnsltTyCd, contract?.cnsltTyNm),
        },
      ]}
    />
  );
}

function AuctionDetails({ row, onView, showNotice }: DetailProps) {
  const { t } = useTranslation();
  const field = useField();
  const auctnNo = row.item.atrzTrgtId;
  const { data: auction } = useAuction(auctnNo ?? null);

  return (
    <Section
      notice="auctionNotice"
      showNotice={showNotice}
      cells={[
        { label: field('noticeNo'), value: auction?.ntcNo ?? auctnNo },
        {
          label: field('approvalDocument'),
          value: (
            <ViewDocument
              name={t(`approval.management.shortDocuments.${row.document}`)}
              disabled={!auctnNo}
              onView={() => onView({ type: 'auction', id: auctnNo as string })}
            />
          ),
        },
        {
          label: field('collateralCode'),
          value: (
            <CodeLink
              code={auction?.cltrAstCd}
              onClick={() => onView({ type: 'collateral', id: auction?.cltrAstCd as string })}
            />
          ),
        },
        {
          label: field('noticeType'),
          value:
            auction &&
            t(`approval.management.noticeTypes.${auction.prntAuctnNo ? 'repeat' : 'new'}`),
        },
        { label: field('startingPrice'), value: moneyText(auction?.bgngPrc, auction?.crncCd) },
        { label: field('auctionDateTime'), value: dateTimeText(auction?.auctnBgngDt) },
      ]}
    />
  );
}

export default function ApprovalDetails(props: DetailProps) {
  const { business, document } = props.row;
  if (business === 'member') return <MemberDetails {...props} />;
  if (business === 'auction') return <AuctionDetails {...props} />;
  if (document === 'nplDeletion') return <NplDeletionDetails {...props} />;
  if (document === 'collateralDeletion') return <CollateralDeletionDetails {...props} />;
  if (document === 'applicationReceipt') return <ApplicationDetails {...props} />;
  return business === 'consulting' ? (
    <ConsultingContractDetails {...props} />
  ) : (
    <BrokerageContractDetails {...props} />
  );
}
