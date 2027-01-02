import type { ParseKeys } from 'i18next';

import type { BoardPath, FileBoard } from '@/api/contents/post-api';
import type { SortState } from '@/hooks/use-paged-list';

// One entry per Content Management menu that is backed by a BBS board.
// The list screen (PostBoard.tsx) and the popup (PostModal.tsx) are driven by it; columns, filters and
// popup rows follow the v0.8 design of each menu (VPA0701 – VPA0708).
// title, itemName, rootMenu, parents and every label hold message keys, translated where they are shown.

export type CategoryOption = {
  value: string;
  label: string;
};

/** How a menu relates to the board's category (PST_KND_CD). */
export type CategoryMode =
  /** Pick one code of a COM_CD group (filter + popup select). */
  | { kind: 'codes'; groupCd: string; label: ParseKeys }
  /** Pick one of a fixed list (filter + popup select). */
  | { kind: 'options'; options: { value: string; label: ParseKeys }[]; label: ParseKeys }
  /** The menu shows exactly one category. */
  | { kind: 'fixed'; value: string }
  /** The board has a single implicit category (careers). */
  | { kind: 'none' };

export type BoardConfig = {
  /** Unique key — also the react-query key. */
  id: string;
  board: BoardPath;
  fileBoard: FileBoard;
  /** First breadcrumb item; 'Content Management' when omitted. */
  rootMenu?: ParseKeys;
  /** Page title; also the last breadcrumb item. */
  title: ParseKeys;
  /** Singular noun of the popup title: "Register <itemName>" / "Edit <itemName>". */
  itemName: ParseKeys;
  titleLabel?: ParseKeys;
  /** Breadcrumb items between "Content Management" and the title. */
  parents?: readonly ParseKeys[];
  category: CategoryMode;
  /**
   * How posting status is saved on edit:
   *  - put:      the PUT body carries category, posting status and pin — no status endpoint (notices, news, npl-announcements)
   *  - body:     `published` travels in the PUT body (careers, legal, about)
   *  - bulk:     PATCH /publish for the single post (service guides)
   */
  statusMode: 'put' | 'body' | 'bulk';
  /** List order before a header sort is picked (and after Reset); omitted = the backend's default order. */
  defaultSort?: SortState;
  /** Flat filter panel: news boards (Screen Design 3838:66855), Notice (3838:64056). */
  flatFilter?: boolean;
  calendarOnly?: boolean;
  singleFilePick?: boolean;
  /**
   * Edit saves with exactly one call: only the posting status changed on a `body` / `bulk` board → PATCH /publish with
   * this one post; anything else (and every change on a `put` board) → PUT /{pstNo}, whose body carries the status too.
   */
  oneSaveCall?: boolean;
  /** Top display (pinned + order 1–5). */
  pin?: boolean;
  /** The board stores a pin but the design shows none: hidden, saved values are kept. */
  hidePin?: boolean;
  /** Thumbnail image (news). */
  thumbnail?: boolean;
  /** Main image (about: portrait / logo). */
  image?: boolean;
  summary?: boolean;
  /** The board stores a summary but the design shows none: hidden, saved values are kept. */
  hideSummary?: boolean;
  /** No "Provide English" / Title (EN) / Content (EN) rows (legal documents). */
  noEnglish?: boolean;
  /** Free tag column / field with this label (document number, section key, partner type…). */
  tag?: {
    label: ParseKeys;
    requestKey: 'docNumber' | 'tag' | 'sectionKey';
    options?: { value: string; label: ParseKeys }[];
    createOnly?: boolean;
    required?: boolean;
    /** Shown before the title (list column) and first in the popup status rows (Notice). */
    first?: boolean;
  };
  /** Person fields: name, email, phone (about). */
  person?: boolean;
  /** Legal document fields, filters and columns. */
  legal?: boolean;
  /** Request key that carries the category on create/update (default `category`). */
  categoryKey?: 'category' | 'section' | 'page' | 'docType';
  contentRequired?: boolean;
  /** English menu name for the Excel file name; set when GET /excel is available. */
  excel?: string;
  /** Content / Content (EN) use the rich text editor (HTML) — boards with a v0.8 popup design. */
  richText?: boolean;
  /** "English" list column (Y / -). */
  englishColumn?: boolean;
  /** "Notice Type" filter: Notice = pinned, General = not pinned. */
  pinnedFilter?: boolean;
};

const NEWS = {
  board: 'news',
  fileBoard: 'NEWS',
  parents: ['content.board.vamcNewsManagement'],
} as const;
const NPL = {
  board: 'npl-announcements',
  fileBoard: 'NPL_ANNOUNCEMENT',
  parents: ['content.board.nplAnnouncementManagement'],
} as const;
const ABOUT = {
  board: 'about',
  fileBoard: 'ABOUT',
  flatFilter: true,
  parents: ['content.board.vamcIntroductionManagement'],
} as const;

// News boards: no pin and no summary in the design (VPA070201P01 – VPA070204P01); Disclosure has no thumbnail.
const newsBoard = (
  id: string,
  title: ParseKeys,
  itemName: ParseKeys,
  category: string,
  excel: string,
  thumbnail = true,
): BoardConfig => ({
  ...NEWS,
  id,
  calendarOnly: id !== 'disclosure',
  singleFilePick: id !== 'disclosure',
  title,
  itemName,
  category: { kind: 'fixed', value: category },
  statusMode: 'put',
  // News lists: newest first by Created Date.
  defaultSort: { sortBy: 'crtDt', sortDirection: 'DESC' },
  oneSaveCall: true,
  flatFilter: true,
  pin: true,
  hidePin: true,
  thumbnail,
  summary: true,
  hideSummary: true,
  contentRequired: true,
  excel,
  richText: true,
  englishColumn: true,
});

const nplBoard = (
  id: string,
  title: ParseKeys,
  itemName: ParseKeys,
  category: string,
  excel: string,
): BoardConfig => ({
  ...NPL,
  id,
  calendarOnly: id !== 'auction-notice',
  singleFilePick: id !== 'auction-notice',
  title,
  itemName,
  category: { kind: 'fixed', value: category },
  statusMode: 'put',
  pin: true,
  summary: true,
  hideSummary: true,
  tag: { label: 'content.documentNo', requestKey: 'docNumber', required: true },
  contentRequired: true,
  excel,
  richText: true,
  englishColumn: true,
  pinnedFilter: true,
});

export const BOARDS = {
  /** A07010000 — VPA07010001 / VPA070100P01 */
  notice: {
    id: 'notice',
    calendarOnly: true,
    singleFilePick: true,
    board: 'notices',
    fileBoard: 'NOTICE',
    title: 'content.board.noticeManagement',
    itemName: 'content.board.noticeItem',
    // The v0.8 design has no category (NTC_MTTR_SE_CD): a new notice gets the backend default (SVC),
    // an edited one keeps its stored value. "Notice Type" is the pinned / general filter.
    category: { kind: 'none' },
    statusMode: 'put',
    oneSaveCall: true,
    pin: true,
    tag: { label: 'content.documentNo', requestKey: 'docNumber', first: true },
    contentRequired: true,
    excel: 'Notice Management',
    richText: true,
    englishColumn: true,
    pinnedFilter: true,
    flatFilter: true,
  },
  /** A07020100 / 0200 / 0300 / 0400 — VPA07020101–2601 + Disclosure */
  news: newsBoard(
    'news',
    'content.board.newsManagement',
    'content.board.newsItem',
    'NWS',
    'News Management',
  ),
  media: newsBoard(
    'media',
    'content.board.mediaManagement',
    'content.board.mediaItem',
    'MED',
    'Media Management',
  ),
  resources: newsBoard(
    'resources',
    'content.board.resourcesManagement',
    'content.board.resourceItem',
    'RSC',
    'Resources Management',
  ),
  disclosure: newsBoard(
    'disclosure',
    'content.board.disclosureManagement',
    'content.board.disclosureItem',
    'DSC',
    'Disclosure Management',
    false,
  ),
  /** A07030100 / 0200 / 0300 — VPA07030101–2901 */
  appraisalNotice: nplBoard(
    'appraisal-notice',
    'content.board.appraisalNoticeManagement',
    'content.board.appraisalNoticeItem',
    'APPR',
    'Appraisal Notice Management',
  ),
  /** VPA07030201 / VPA070302P01 v0.8: no "Notice Type" filter and no "Pin to Top" (list or popup). */
  saleBrokerageNotice: {
    ...nplBoard(
      'sale-brokerage-notice',
      'content.board.saleBrokerageNoticeManagement',
      'content.board.saleBrokerageNoticeItem',
      'SALE',
      'Sale Brokerage Notice Management',
    ),
    pinnedFilter: false,
    hidePin: true,
    // Newest first by Created Date.
    defaultSort: { sortBy: 'crtDt', sortDirection: 'DESC' },
  },
  /** VPA06040001 / VPA060400P01: no "Notice Type" filter and no "Pin to Top" (list or popup). */
  auctionNotice: {
    ...nplBoard(
      'auction-notice',
      'content.board.auctionNoticeManagement',
      'content.board.auctionNoticeItem',
      'AUCT',
      'Auction Notice Management',
    ),
    rootMenu: 'content.board.auctionManagement',
    parents: [],
    pinnedFilter: false,
    hidePin: true,
    // Newest first by Created Date.
    defaultSort: { sortBy: 'crtDt', sortDirection: 'DESC' },
  },
  /** A07070000 — VPA07070001 / VPA070700P01 */
  legal: {
    id: 'legal',
    board: 'legal-documents',
    fileBoard: 'LEGAL',
    title: 'content.board.legalDocumentsManagement',
    itemName: 'content.board.legalDocumentItem',
    category: { kind: 'none' },
    categoryKey: 'docType',
    statusMode: 'body',
    // Search panel 3838:71287: same flat 4 × 385px columns as the news boards.
    flatFilter: true,
    legal: true,
    hideSummary: true,
    noEnglish: true,
    excel: 'Legal Documents Management',
    richText: true,
  },
  /** A07080000 — VPA07080001 / VPA070800P01 */
  careers: {
    id: 'careers',
    board: 'careers',
    fileBoard: 'CAREER',
    title: 'content.board.careersManagement',
    itemName: 'content.board.careerPostItem',
    category: { kind: 'none' },
    statusMode: 'body',
    // Only Publish Status changed → PATCH /publish; anything else → PUT; nothing changed → [Edit] disabled.
    oneSaveCall: true,
    pin: true,
    contentRequired: true,
    excel: 'Careers Management',
    richText: true,
    englishColumn: true,
  },
  /** A07100500 — leadership sections of the About board */
  leadership: {
    ...ABOUT,
    id: 'leadership',
    title: 'content.board.leadershipManagement',
    itemName: 'content.board.leaderItem',
    titleLabel: 'messages.content.about.position',
    category: {
      kind: 'options',
      label: 'content.board.section',
      options: [
        { value: 'BEXB', label: 'content.board.membersCouncil' },
        { value: 'BDIR', label: 'content.board.boardOfDirectors' },
        { value: 'BSPV', label: 'content.board.supervisoryBoard' },
      ],
    },
    categoryKey: 'section',
    statusMode: 'body',
    image: true,
    summary: true,
    person: true,
    tag: {
      label: 'messages.content.about.gender',
      requestKey: 'tag',
      required: true,
      options: [
        { value: 'M', label: 'messages.content.about.male' },
        { value: 'F', label: 'messages.content.about.female' },
      ],
    },
  },
  /** A07100600 — partner section of the About board */
  partners: {
    ...ABOUT,
    id: 'partners',
    title: 'content.board.partnersManagement',
    itemName: 'content.board.partnerItem',
    titleLabel: 'messages.content.about.partnerName',
    category: { kind: 'fixed', value: 'PRTN' },
    categoryKey: 'section',
    statusMode: 'body',
    image: true,
    tag: {
      label: 'messages.content.about.partnerType',
      requestKey: 'tag',
      required: true,
      options: [
        { value: 'DOMESTIC', label: 'messages.content.about.domestic' },
        { value: 'FOREIGN', label: 'messages.content.about.foreign' },
      ],
    },
  },
  /** A07110000 */
  serviceGuide: {
    id: 'service-guide',
    board: 'service-guides',
    fileBoard: 'SERVICE_GUIDE',
    title: 'content.board.serviceGuideManagement',
    itemName: 'content.board.serviceGuideSectionItem',
    category: {
      kind: 'options',
      label: 'content.board.page',
      options: [
        { value: 'TRD', label: 'content.board.pageTrading' },
        { value: 'BUY', label: 'content.board.pagePurchase' },
        { value: 'SELL', label: 'content.board.pageSale' },
        { value: 'CNSL', label: 'content.board.pageConsulting' },
        { value: 'FEE', label: 'content.board.pageFee' },
      ],
    },
    categoryKey: 'page',
    statusMode: 'bulk',
    summary: true,
    tag: {
      label: 'content.board.sectionKey',
      requestKey: 'sectionKey',
      createOnly: true,
      required: true,
    },
    contentRequired: true,
  },
  /** A07090000 — the AUC page of the service guide board */
  auctionGuide: {
    id: 'auction-guide',
    board: 'service-guides',
    fileBoard: 'SERVICE_GUIDE',
    title: 'content.board.auctionGuideManagement',
    itemName: 'content.board.auctionGuideSectionItem',
    category: { kind: 'fixed', value: 'AUC' },
    categoryKey: 'page',
    statusMode: 'bulk',
    summary: true,
    tag: {
      label: 'content.board.sectionKey',
      requestKey: 'sectionKey',
      createOnly: true,
      required: true,
    },
    contentRequired: true,
  },
} satisfies Record<string, BoardConfig>;
