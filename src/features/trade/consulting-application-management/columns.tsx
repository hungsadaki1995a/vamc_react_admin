import type { TableColumnsType } from 'antd';
import { FileText } from 'lucide-react';
import headerStyles from './columns.module.scss';
import { applicationNo, type TradeApplicationListItem as Row } from '@/api/trade/trade-api';
import StatusBadge from '@/components/common/badge/StatusBadge';
import { channels, consultingTypes, labels } from './filters';
import styles from '@/components/common/sys-ui/system-page.module.scss';
import { formatDateTime, formatDmy } from '@/utils/date-format';

export function progress(r: Row) {
  const fallback = {
    RCPT: 'RECEIVED',
    PRCS: 'RECEIVED',
    DCIN: 'ADDITIONAL_INFO_REQUIRED',
    DCOK: 'DOCUMENTS_COMPLETE',
    CMPL: 'ACCEPTED',
    CNCL: 'DISCONTINUED',
  } as const;
  const code =
    r.displayStatus && Object.hasOwn(labels, r.displayStatus)
      ? (r.displayStatus as keyof typeof labels)
      : r.approvalStage === 'IN_APPROVAL'
        ? 'PENDING_APPROVAL'
        : r.srvcPrcsSttsCd
          ? fallback[r.srvcPrcsSttsCd]
          : undefined;
  const status = code && labels[code];
  const form = code === 'RECEIVED' || code === 'ADDITIONAL_INFO_REQUIRED';
  const approval = code === 'DOCUMENTS_COMPLETE' || code === 'PENDING_APPROVAL';
  const document = form ? 'Application Form' : approval ? 'Acceptance Approval' : '-';
  const state = form
    ? 'Received'
    : !approval
      ? '-'
      : r.approvalStage === 'REJECTED'
        ? 'Rejected'
        : code === 'PENDING_APPROVAL'
          ? 'In Approval'
          : r.approvalStage === 'APPROVED'
            ? 'Approved'
            : 'Not Requested';
  const color = form
    ? 'orange'
    : state === 'Rejected'
      ? 'red'
      : state === 'Approved'
        ? 'green'
        : 'gray';
  return { status, document, state, color } as const;
}
type Value = (r: Row) => string | undefined;
const compare = (value: Value) => (a: Row, b: Row) =>
  (value(a) ?? '').localeCompare(value(b) ?? '', 'en', { numeric: true });
const action = (r: Row) =>
  r.availableAction === 'RECEIVE'
    ? 'Assign Staff'
    : r.availableAction === 'REQUEST_APPROVAL'
      ? 'Request Approval'
      : '-';
const channel = (r: Row) =>
  r.aplyPathCd === 'WEB' || r.aplyPathCd === 'MANL' ? channels[r.aplyPathCd] : r.aplyPathCd;

export function consultingColumns(
  typeLabel: (code: string) => string,
  canWrite: boolean,
  open: (id: string, action?: 'receipt' | 'request' | 'view') => void,
): TableColumnsType<Row> {
  const text = (
    title: string,
    width: number,
    value: Value,
    align: 'left' | 'center' = 'center',
  ) => ({
    title,
    key: title,
    onHeaderCell: () => ({ className: headerStyles.centered }),
    width,
    align,
    sorter: compare(value),
    render: (_: unknown, r: Row) => value(r) || '-',
  });
  return [
    {
      title: 'Progress',
      align: 'center',
      key: 'progress',
      children: [
        {
          ...text('Application Status', 165, (r) => progress(r).status?.[0]),
          render: (_, r) => {
            const { status } = progress(r);
            return status ? (
              <StatusBadge color={status[1]} variant="filled">
                {status[0]}
              </StatusBadge>
            ) : (
              '-'
            );
          },
        },
        text('Document', 170, (r) => progress(r).document, 'left'),
        {
          ...text('Document Status', 150, (r) => progress(r).state),
          render: (_, r) => {
            const { state, color } = progress(r);
            return state === '-' ? '-' : <StatusBadge color={color}>{state}</StatusBadge>;
          },
        },
        {
          ...text('Action', 135, action),
          render: (_, r) =>
            canWrite && action(r) !== '-' ? (
              <button
                type="button"
                className={`${styles.btn} ${styles.btnTiny}`}
                onClick={() =>
                  open(r.srvcAplyId, r.availableAction === 'RECEIVE' ? 'receipt' : 'request')
                }
              >
                {action(r)}
              </button>
            ) : (
              '-'
            ),
        },
      ],
    },
    {
      ...text('Application No.', 165, applicationNo),
      render: (_, r) => (
        <button type="button" className={styles.cellLink} onClick={() => open(r.srvcAplyId)}>
          {applicationNo(r)}
        </button>
      ),
    },
    {
      ...text('Application Form', 155, (r) => r.aplyFormYn),
      render: (_, r) =>
        r.aplyFormYn === 'Y' ? (
          <button
            type="button"
            aria-label={`Application Form ${applicationNo(r)}`}
            className={styles.cellLink}
            onClick={() => open(r.srvcAplyId, 'view')}
          >
            <FileText size={15} />
          </button>
        ) : (
          '-'
        ),
    },
    {
      ...text('Application Date', 150, (r) => r.srvcAplyDmy?.replace(/^(..)(..)(....)$/, '$3$2$1')),
      render: (_, r) => formatDmy(r.srvcAplyDmy).replaceAll('/', '-'),
    },
    text(
      'Consulting Type',
      145,
      (r) =>
        (r.cnsltTyCd && consultingTypes[r.cnsltTyCd]) ||
        r.cnsltTyNm ||
        (r.cnsltDmndSeCd && typeLabel(r.cnsltDmndSeCd)),
    ),
    text('Application Channel', 175, channel),
    text('Applicant', 140, (r) => r.mbrNm, 'left'),
    text('Member Code', 135, (r) => r.mbrNo),
    text('Company/Affiliation', 310, (r) => r.orgnzNm, 'left'),
    text('NPL Code / LOT Code', 190, (r) =>
      r.bndLotYn === 'Y' ? r.bndLotNo || r.bndLotNm : r.bndCd,
    ),
    text('Receiver', 120, (r) => r.rcptEmpNm),
    {
      ...text('Approval Date', 135, (r) => r.aprvDt),
      render: (_, r) => formatDateTime(r.aprvDt).split(' ')[0].replaceAll('/', '-'),
    },
  ];
}
