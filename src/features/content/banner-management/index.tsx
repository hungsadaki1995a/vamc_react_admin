import { useState } from 'react';
import i18n from '@/lib/i18n';
import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import type { Banner } from '@/api/contents/banner-api';
import {
  DateTimeText,
  SysButton,
  SysPage,
  SysTable,
  SysTitleBar,
} from '@/components/common/sys-ui/SysListUi';
import BannerModal from './BannerModal';
import BannerThumb from './BannerThumb';
import { BANNER_HOME_POSITION, BANNER_LIST_SIZE, BANNER_MAX } from './banner-constants';
import { useBanners } from './use-banners';
import styles from './banner-management.module.scss';

// Banner Management - List (VPA07060101), menu A07060100.
// Design: no search filter, "Search Results | Total n / Max 5", rows in display order, row click → edit popup.
// The screen lists the user home banner area; every banner there is shown on the user home.

const HOME_SEARCH = { positionId: BANNER_HOME_POSITION };

const byText = (a?: string, b?: string) => (a ?? '').localeCompare(b ?? '');

/** Popup state: closed, register (null) or edit (row). */
type ModalState = { banner: Banner | null } | null;

const getColumns = (): TableColumnsType<Banner> => [
  {
    title: i18n.t('common.order'),
    dataIndex: 'order',
    key: 'order',
    width: 80,
    defaultSortOrder: 'ascend',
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
  const { data, isFetching, error } = useBanners(HOME_SEARCH, 1, BANNER_LIST_SIZE);
  const [modal, setModal] = useState<ModalState>(null);

  const banners = data?.content ?? [];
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
      <div className={styles.sectionHeader}>
        <div className={styles.sectionTitle}>
          <span>{t('common.searchResults')}</span>
          <span className={styles.sectionTotal}>
            {t('common.total')} <strong>{total}</strong> {t('content.max')} {BANNER_MAX}
          </span>
          {error && <span className={styles.errorText}>{error.message}</span>}
        </div>
        {canWrite && (
          <SysButton
            look="navy"
            disabled={total >= BANNER_MAX}
            onClick={() => setModal({ banner: null })}
          >
            {t('common.new')}
          </SysButton>
        )}
      </div>
      <SysTable<Banner>
        rowKey="bannerId"
        className={
          banners.length === 0 ? `${styles.listTable} ${styles.emptyTable}` : styles.listTable
        }
        tableLayout="fixed"
        columns={getColumns()}
        dataSource={banners}
        loading={isFetching}
        locale={{ emptyText: t('messages.content.banner.empty') }}
        onRowClick={(banner) => setModal({ banner })}
      />
      {modal && (
        <BannerModal
          key={modal.banner?.bannerId ?? 'new'}
          banner={modal.banner}
          bannerCount={total}
          nextOrder={total + 1}
          canWrite={canWrite}
          onClose={() => setModal(null)}
        />
      )}
    </SysPage>
  );
}
