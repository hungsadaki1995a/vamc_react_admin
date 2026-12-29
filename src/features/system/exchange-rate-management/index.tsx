import { useState } from 'react';
import i18n from '@/lib/i18n';
import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import { useNotify } from '@/hooks/use-notify';
import type { ExchangeRateItem, ExchangeRateRun } from '@/api/system/exchange-rate-api';
import { SYS_DIALOG_LABELS } from '@/config/sys-messages';
import {
  DateTimeText,
  ResultBadge,
  SysButton,
  SysTable,
  SysTitleBar,
  SysPage,
} from '@/components/common/sys-ui/SysListUi';
import { apiErrorCode, errorMessage } from '@/utils/system-utils';
import BatchHistoryModal from '@/features/system/batch-management/BatchHistoryModal';
import { EXCHANGE_RATE_SYNC_JOB } from '@/features/system/batch-management/batch-utils';
import { formatRate, formatRunBy, formatSchedule } from './exchange-rate-utils';
import { useExchangeRateStatus, useSyncExchangeRates } from './use-exchange-rates';
import styles from './exchange-rate-management.module.scss';

/** Client-side compare for the frame's sort arrows; empty values ("-") sort as the lowest. */
function byNumber<T>(pick: (row: T) => number | null | undefined) {
  return (a: T, b: T) => {
    const x = pick(a) ?? null;
    const y = pick(b) ?? null;
    if (x === null || y === null) return (x === null ? 0 : 1) - (y === null ? 0 : 1);
    return x - y;
  };
}

function byText<T>(pick: (row: T) => string | null | undefined) {
  return (a: T, b: T) => (pick(a) ?? '').localeCompare(pick(b) ?? '');
}

const getRateColumns = (): TableColumnsType<ExchangeRateItem> => [
  {
    title: i18n.t('system.currency'),
    dataIndex: 'currencyCode',
    align: 'center',
    sorter: byText((r) => r.currencyCode),
  },
  {
    title: i18n.t('system.buyCash'),
    dataIndex: 'cashBuy',
    align: 'center',
    sorter: byNumber((r) => r.cashBuy),
    render: (value?: number | null) => formatRate(value),
  },
  {
    title: i18n.t('system.buyTransfer'),
    dataIndex: 'transferBuy',
    align: 'center',
    sorter: byNumber((r) => r.transferBuy),
    render: (value?: number | null) => formatRate(value),
  },
  {
    title: i18n.t('system.sell'),
    dataIndex: 'sell',
    align: 'center',
    sorter: byNumber((r) => r.sell),
    render: (value?: number | null) => formatRate(value),
  },
];

const getRunColumns = (): TableColumnsType<ExchangeRateRun> => [
  {
    title: i18n.t('system.runDateTime'),
    dataIndex: 'startedAt',
    align: 'center',
    // ISO date-time strings sort chronologically as text.
    sorter: byText((r) => r.startedAt),
    render: (value?: string) => <DateTimeText value={value} />,
  },
  {
    title: i18n.t('system.result'),
    dataIndex: 'result',
    align: 'center',
    sorter: byText((r) => r.result),
    render: (value?: string) => <ResultBadge value={value} />,
  },
  {
    title: i18n.t('system.runBy'),
    dataIndex: 'runBy',
    align: 'center',
    sorter: byText((r) => formatRunBy(r.runBy)),
    render: (value?: string) => formatRunBy(value),
  },
];

/** Exchange Rate Management - List (VPA09010401, menu A09010400), incl. the Sync Failed state. */
export default function ExchangeRateManagement() {
  const { t } = useTranslation();
  const { toast, dialog } = useNotify();
  const { data: status, isFetching } = useExchangeRateStatus();
  const sync = useSyncExchangeRates();
  const [historyOpen, setHistoryOpen] = useState(false);

  // Sync Failed state: only the Last Run badge turns Failed; base date/time and rates keep the last good values.
  // C01 — the design uses [Cancel] / [Sync] here (not [Close]).
  const confirmSync = () =>
    dialog.confirm({
      content: t('messages.system.exchangeRate.confirmSync'),
      okText: SYS_DIALOG_LABELS.sync,
      cancelText: t('messages.dialog.cancel'),
      onOk: async () => {
        try {
          await sync.sync();
          toast.success(t('messages.system.exchangeRate.synced'));
        } catch (error) {
          const code = apiErrorCode(error);
          if (code === 'BAT007') toast.error(t('messages.system.exchangeRate.syncRunning'));
          else if (code === 'EXR001')
            dialog.error({ content: t('messages.system.exchangeRate.syncFailed') });
          else toast.error(errorMessage(error, t('messages.system.exchangeRate.syncFailed')));
        }
      },
    });

  return (
    <SysPage>
      <SysTitleBar
        title={t('system.exchangeRateManagement')}
        breadcrumb={[
          t('system.systemOperationManagement'),
          t('system.nplPlatformManagement'),
          t('system.exchangeRateManagement'),
        ]}
      />

      <section className={styles.syncPanel}>
        <div className={styles.syncHeader}>
          <h2 className={styles.blockTitle}>{t('system.syncStatus')}</h2>
          {status?.canSync && (
            <SysButton look="outline" loading={sync.isPending} onClick={confirmSync}>
              {t('system.syncNow')}
            </SysButton>
          )}
        </div>
        <div className={styles.syncCard}>
          <div className={styles.syncItem}>
            <span className={styles.syncLabel}>{t('system.source')}</span>
            <strong className={styles.syncValue}>{status?.source ?? '-'}</strong>
          </div>
          <div className={styles.syncItem}>
            <span className={styles.syncLabel}>{t('system.baseDateTime')}</span>
            <strong className={styles.syncValue}>
              <DateTimeText value={status?.baseDateTime} />
            </strong>
          </div>
          <div className={styles.syncItem}>
            <span className={styles.syncLabel}>{t('system.lastRun')}</span>
            <span className={styles.syncBadge}>
              <ResultBadge value={status?.lastRun?.result} />
            </span>
          </div>
          <div className={styles.syncItem}>
            <span className={styles.syncLabel}>{t('system.runSchedule')}</span>
            <strong className={styles.syncValue}>{formatSchedule(status?.schedule)}</strong>
          </div>
        </div>
      </section>

      <div className={styles.columns}>
        <section className={styles.block}>
          <div className={styles.blockHeader}>
            <h2 className={styles.blockTitle}>{t('system.exchangeRatesShownToUsers')}</h2>
          </div>
          <SysTable<ExchangeRateItem>
            rowKey="currencyCode"
            columns={getRateColumns()}
            dataSource={status?.rates}
            className={styles.blockTable}
            fill
            loading={isFetching && !status}
          />
        </section>
        <section className={styles.block}>
          <div className={styles.blockHeader}>
            <h2 className={styles.blockTitle}>{t('system.recentRuns')}</h2>
            <SysButton onClick={() => setHistoryOpen(true)}>{t('system.viewAllHistory')}</SysButton>
          </div>
          <SysTable<ExchangeRateRun>
            rowKey={(row) => `${row.startedAt ?? ''}-${row.triggerType ?? ''}`}
            columns={getRunColumns()}
            dataSource={status?.recentRuns}
            className={styles.blockTable}
            fill
            loading={isFetching && !status}
          />
        </section>
      </div>

      {historyOpen && (
        <BatchHistoryModal jobName={EXCHANGE_RATE_SYNC_JOB} onClose={() => setHistoryOpen(false)} />
      )}
    </SysPage>
  );
}
