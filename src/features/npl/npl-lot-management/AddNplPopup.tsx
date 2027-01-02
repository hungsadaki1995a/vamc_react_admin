import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import type { TableColumnsType } from 'antd';
import { search as searchIcon } from '@/assets/images';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import { SysButton, SysPager, SysTable } from '@/components/common/sys-ui/SysListUi';
import { SysFormModal } from '@/components/common/sys-ui/SysFormUi';
import { SYS_PAGE_SIZE } from '@/config/sys-constants';
import { useNotify } from '@/hooks/use-notify';
import { usePagedList } from '@/hooks/use-paged-list';
import { errorMessage } from '@/utils/system-utils';
import type { NplLotNpl } from '@/api/npl/npl-api';
import { formatMoney } from '../npl-management/npl-utils';
import { LOT_NPL_MAX, lotCurrency } from './lot-utils';
import { useNplLotCandidates } from './use-npl-lots';
import styles from './npl-lot-management.module.scss';

// Add NPL (VPA040500P02): NPLs in no other LOT. They join the component list and are saved with its [Save].

interface Filter {
  searchBy: 'bndCd' | 'bndNm';
  keyword: string;
}

const INITIAL: Filter = { searchBy: 'bndCd', keyword: '' };
const SEARCH_BY_KEYS = { bndCd: 'npl.lot.nplCode', bndNm: 'npl.lot.nplName' } as const;
/** Longest keyword the server takes. */
const KEYWORD_MAX: Record<Filter['searchBy'], number> = { bndCd: 10, bndNm: 200 };

/** EXPSR_STTS_CD. */
const DISCLOSURE_KEYS = {
  BF: 'npl.shared.disclosureStatus.BF',
  ON: 'npl.shared.disclosureStatus.ON',
  SP: 'npl.shared.disclosureStatus.SP',
  SC: 'npl.shared.disclosureStatus.SC',
} as const;

const disclosureText = (t: TFunction, code?: string) => {
  const key = code ? DISCLOSURE_KEYS[code as keyof typeof DISCLOSURE_KEYS] : undefined;
  return key ? t(key) : code || '-';
};

const columnsOf = (t: TFunction): TableColumnsType<NplLotNpl> => [
  { title: t('npl.lot.nplCode'), dataIndex: 'bndCd', sorter: true, width: 140, align: 'center' },
  {
    title: t('npl.lot.nplName'),
    dataIndex: 'bndNm',
    sorter: true,
    ellipsis: true,
    render: (v?: string) => v || '-',
  },
  {
    title: t('npl.lot.debtor'),
    dataIndex: 'rprsDbtrCd',
    sorter: true,
    width: 130,
    align: 'center',
    render: (v?: string) => v || '-',
  },
  {
    title: t('npl.lot.proposedPrice'),
    dataIndex: 'prpDspslPrc',
    sorter: true,
    width: 153,
    align: 'right',
    render: (v: number | undefined, row) => formatMoney(v, row.crncCd || undefined),
  },
  {
    title: t('npl.lot.disclosureStatus'),
    dataIndex: 'expsrSttsCd',
    sorter: true,
    width: 144,
    align: 'center',
    render: (v?: string) => disclosureText(t, v),
  },
];

const sameCurrency = (npl: NplLotNpl, currency?: string) =>
  !currency || !npl.crncCd || npl.crncCd === currency;

interface AddNplPopupProps {
  lotId: string;
  /** Component NPLs on the screen, saved or not. */
  current: NplLotNpl[];
  /** Saved NPLs excluded on the screen: the server still counts them as part of the LOT, so it does not list them. */
  excluded: NplLotNpl[];
  onAdd: (npls: NplLotNpl[]) => void;
  onClose: () => void;
}

export default function AddNplPopup({
  lotId,
  current,
  excluded,
  onAdd,
  onClose,
}: AddNplPopupProps) {
  const { t } = useTranslation();
  const { toast } = useNotify();
  const columns = useMemo(() => columnsOf(t), [t]);
  const list = usePagedList<Filter>(INITIAL);
  const keyword = list.applied.keyword.trim();
  const { data, error, isFetching, refetch } = useNplLotCandidates(
    lotId,
    keyword ? { [list.applied.searchBy]: keyword } : {},
    list.pageQuery,
  );
  // Kept across pages and searches.
  const [picked, setPicked] = useState<NplLotNpl[]>([]);

  const matches = (npl: NplLotNpl) =>
    (npl[list.applied.searchBy] ?? '').toLocaleLowerCase().includes(keyword.toLocaleLowerCase());
  /** Excluded NPLs can be taken back from the top of the first page. */
  const rows = [...(list.page === 1 ? excluded.filter(matches) : []), ...(data?.content ?? [])];

  const currency = lotCurrency(current) ?? lotCurrency(picked);
  const inLot = (npl: NplLotNpl) => current.some((row) => row.bndCd === npl.bndCd);

  const pick = (keys: string[]) => {
    const known = new Map([...picked, ...rows].map((npl) => [npl.bndCd, npl]));
    const next = keys.flatMap((key) => known.get(key) ?? []).filter((npl) => !inLot(npl));
    // "Select all" in a LOT without a currency yet: the first NPL sets it.
    const bound = lotCurrency(current) ?? lotCurrency(next);
    const accepted = next.filter((npl) => sameCurrency(npl, bound));
    setPicked(accepted);
    if (accepted.length < next.length) toast.info(t('messages.npl.lotOtherCurrency'));
  };

  const toggle = (npl: NplLotNpl) => {
    if (inLot(npl) || !sameCurrency(npl, currency)) return;
    const keys = picked.map((row) => row.bndCd);
    pick(keys.includes(npl.bndCd) ? keys.filter((key) => key !== npl.bndCd) : [...keys, npl.bndCd]);
  };

  const search = () => {
    if (!list.search()) void refetch();
  };

  const handleAdd = () => {
    if (current.length + picked.length > LOT_NPL_MAX) {
      toast.error(t('messages.npl.lotNplLimit', { max: LOT_NPL_MAX }));
      return;
    }
    onAdd(picked);
  };

  return (
    <SysFormModal
      open
      width={800}
      title={t('npl.lot.addNpl')}
      heading={false}
      submitText={t('trade.common.add')}
      submitDisabled={picked.length === 0}
      onSubmit={handleAdd}
      onCancel={onClose}
    >
      <div className={styles.addSearch}>
        <AppSelect<string>
          className={styles.addSearchBy}
          value={list.draft.searchBy}
          options={[
            { value: 'bndCd', label: t(SEARCH_BY_KEYS.bndCd) },
            { value: 'bndNm', label: t(SEARCH_BY_KEYS.bndNm) },
          ]}
          onChange={(value) => {
            const searchBy = value as Filter['searchBy'];
            list.setDraft({
              searchBy,
              keyword: list.draft.keyword.slice(0, KEYWORD_MAX[searchBy]),
            });
          }}
        />
        <TextInput
          className={styles.addSearchInput}
          prefix={<img src={searchIcon} alt="" width={16} height={16} />}
          placeholder={t(SEARCH_BY_KEYS[list.draft.searchBy])}
          value={list.draft.keyword}
          maxLength={KEYWORD_MAX[list.draft.searchBy]}
          onChange={(e) => list.setDraft({ keyword: e.target.value })}
          onPressEnter={search}
        />
        <SysButton onClick={search}>{t('common.search')}</SysButton>
      </div>
      {error && <p className={styles.addError}>{errorMessage(error)}</p>}
      <SysTable<NplLotNpl>
        rowKey="bndCd"
        tableLayout="fixed"
        columns={columns}
        dataSource={rows}
        loading={isFetching}
        scroll={{ y: 380 }}
        sort={list.sort}
        onSortChange={list.setSort}
        onRowClick={toggle}
        rowSelection={{
          columnWidth: 40,
          preserveSelectedRowKeys: true,
          selectedRowKeys: [...current, ...picked].map((npl) => npl.bndCd),
          getCheckboxProps: (npl) => ({
            disabled: inLot(npl) || !sameCurrency(npl, currency),
            title: sameCurrency(npl, currency) ? undefined : t('messages.npl.lotOtherCurrency'),
          }),
          onChange: (keys) => pick(keys.map(String)),
        }}
      />
      <SysPager
        page={list.page}
        pageSize={SYS_PAGE_SIZE}
        total={data?.totalElements ?? 0}
        onChange={list.setPage}
      />
    </SysFormModal>
  );
}
