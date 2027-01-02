import { useState } from 'react';
import i18n from '@/lib/i18n';
import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import type { Banner, BannerPosition } from '@/api/contents/banner-api';
import AppSelect from '@/components/inputs/AppSelect';
import {
  DateTimeText,
  SysButton,
  SysFilterItem,
  SysFilterPanel,
  SysPage,
  SysSearchActions,
  SysTable,
  SysTitleBar,
} from '@/components/common/sys-ui/SysListUi';
import BannerModal from './BannerModal';
import BannerThumb from './BannerThumb';
import { BANNER_LIST_SIZE } from './banner-constants';
import { useBannerPositions, useBanners } from './use-banners';
import styles from './banner-management.module.scss';

// Banner Management - List (VPA07060101), menu A07060100.

const byText = (a?: string, b?: string) => (a ?? '').localeCompare(b ?? '');

/** Popup state: closed, register (null) or edit (row). */
type ModalState = { banner: Banner | null } | null;

const getColumns = (
  positions: BannerPosition[],
  rank: (row: Banner) => number,
): TableColumnsType<Banner> => [
  {
    title: i18n.t('content.bannerLocation'),
    dataIndex: 'positionId',
    key: 'positionId',
    width: 220,
    sorter: (a, b) => rank(a) - rank(b),
    render: (id: string) => positions.find((p) => p.positionId === id)?.positionName ?? id,
  },
  {
    title: i18n.t('common.order'),
    dataIndex: 'order',
    key: 'order',
    width: 80,
    sorter: (a, b) => (a.order ?? 0) - (b.order ?? 0),
  },
  {
    title: i18n.t('content.image'),
    key: 'image',
    width: 200,
    align: 'center',
    render: (_v, row) => <BannerThumb fileUnqId={row.imageFileId} alt={row.title} />,
  },
  {
    title: i18n.t('content.bannerTitle'),
    dataIndex: 'title',
    key: 'title',
    ellipsis: true,
    sorter: (a, b) => byText(a.title, b.title),
  },
  {
    title: i18n.t('common.modifiedDate'),
    dataIndex: 'mdfcnDt',
    key: 'mdfcnDt',
    width: 130,
    align: 'center',
    sorter: (a, b) => byText(a.mdfcnDt ?? a.crtDt, b.mdfcnDt ?? b.crtDt),
    render: (v: string | undefined, row) => <DateTimeText value={v ?? row.crtDt} />,
  },
  {
    title: i18n.t('common.modifiedBy'),
    dataIndex: 'mdfcnBy',
    key: 'mdfcnBy',
    width: 130,
    sorter: (a, b) => byText(a.mdfcnBy ?? a.crtBy, b.mdfcnBy ?? b.crtBy),
    render: (v: string | undefined, row) => v || row.crtBy || '-',
  },
];

export default function BannerManagement() {
  const { t } = useTranslation();
  const { canWrite } = useMenuPermission();
  const [draft, setDraft] = useState('');
  const [applied, setApplied] = useState('');
  const [tableVersion, setTableVersion] = useState(0);
  const { data, isFetching, error, refetch } = useBanners(
    { positionId: applied || undefined },
    1,
    BANNER_LIST_SIZE,
  );
  const locations = useBannerPositions();
  const positions = (locations.data ?? []).map((p) =>
    p.positionId === 'BROKERAGE_TOP' ? { ...p, positionName: t('content.brokerageBanner') } : p,
  );
  const [modal, setModal] = useState<ModalState>(null);

  const apply = (id: string) => {
    if (id === applied) void refetch();
    else setApplied(id);
    void locations.refetch();
  };
  const rank = (row: Banner) => positions.findIndex((p) => p.positionId === row.positionId);
  const banners = [...(data?.content ?? [])].sort((a, b) => rank(a) - rank(b) || a.order - b.order);
  const total = data?.totalElements ?? 0;

  return (
    <SysPage>
      <SysTitleBar
        title={t('content.bannerManagement')}
        breadcrumb={[
          t('content.contentManagement'),
          t('content.siteDisplayManagement'),
          t('content.bannerManagement'),
        ]}
      />
      <SysFilterPanel>
        <SysFilterItem label={t('content.bannerLocation')}>
          <AppSelect
            value={draft}
            options={[
              { value: '', label: t('common.all') },
              ...positions.map((p) => ({ value: p.positionId, label: p.positionName })),
            ]}
            onChange={setDraft}
          />
        </SysFilterItem>
      </SysFilterPanel>
      <SysSearchActions
        loading={isFetching}
        onSearch={() => apply(draft)}
        onReset={() => {
          setDraft('');
          setTableVersion((version) => version + 1);
          apply('');
        }}
      />
      <div className={styles.sectionHeader}>
        <div className={styles.sectionTitle}>
          <span>{t('common.searchResults')}</span>
          <span className={styles.sectionTotal}>
            {t('common.total')} <strong>{total}</strong>
          </span>
          {(error || locations.error) && (
            <span className={styles.errorText}>{(error ?? locations.error)?.message}</span>
          )}
        </div>
        {canWrite && (
          <SysButton
            look="navy"
            disabled={positions.every((p) => p.full)}
            onClick={() => setModal({ banner: null })}
          >
            {t('common.new')}
          </SysButton>
        )}
      </div>
      <SysTable<Banner>
        key={tableVersion}
        rowKey="bannerId"
        className={
          banners.length === 0 ? `${styles.listTable} ${styles.emptyTable}` : styles.listTable
        }
        tableLayout="fixed"
        columns={getColumns(positions, rank)}
        dataSource={banners}
        loading={isFetching}
        locale={{ emptyText: t('messages.content.banner.empty') }}
        onRowClick={(banner) => setModal({ banner })}
      />
      {modal && (
        <BannerModal
          key={modal.banner?.bannerId ?? 'new'}
          banner={modal.banner}
          positions={positions}
          canWrite={canWrite}
          onClose={() => setModal(null)}
        />
      )}
    </SysPage>
  );
}
