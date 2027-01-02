import { Fragment, useState } from 'react';
import type { ReactNode } from 'react';
import i18n from '@/lib/i18n';
import { useTranslation } from 'react-i18next';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import AppCheckbox from '@/components/inputs/AppCheckbox';
import AppDatePicker from '@/components/inputs/AppDatePicker';
import AppRadio from '@/components/inputs/AppRadio';
import AppSelect from '@/components/inputs/AppSelect';
import Spinbox from '@/components/inputs/Spinbox';
import TextArea from '@/components/inputs/TextArea';
import TextInput from '@/components/inputs/TextInput';
import RichTextEditor from './RichTextEditor';
import { hasRichContent } from './content-validation';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import { useNotify } from '@/hooks/use-notify';
import type { ContentFile, LegalOptions, PostDetail, YesNo } from '@/api/contents/post-api';
import { SysButton } from '@/components/common/sys-ui/SysListUi';
import { SysField, SysFieldGrid, SysFormModal } from '@/components/common/sys-ui/SysFormUi';
import { API_DATE_DMY, SYS_DATE_FORMAT } from '@/config/sys-constants';
import { SYS_DIALOG_LABELS, SYS_MESSAGES } from '@/config/sys-messages';
import { errorMessage } from '@/utils/system-utils';
import { useSysDialogs } from '@/hooks/use-sys-dialogs';
import type { BoardConfig, CategoryOption } from './board-config';
import { AttachmentSection, ImageField, ThumbnailField } from './PostFiles';
import { useCommitPostFiles } from './use-content-files';
import type { PostFileIds } from './use-content-files';
import { useDeletePosts, usePost, useSavePost } from './use-posts';
import type { SavePostVariables } from './use-posts';
import styles from './post.module.scss';

dayjs.extend(customParseFormat);

// Register / Edit popup of a content board (v0.8 VPA070100P01 – VPA070800P01):
// label | field grid (status rows, title, content, Provide English, title / content EN),
// "Attachments  Total n" block, footer [Delete] … [Cancel] [Register | Edit].
// Which rows appear is decided by the board config.

interface PostModalProps {
  config: BoardConfig;
  /** null = register a new post. */
  pstNo: string | null;
  canWrite: boolean;
  initialCategory?: string;
  categoryOptions: CategoryOption[];
  categoryLabel: string;
  legalOptions?: LegalOptions;
  onClose: () => void;
}

interface FormState {
  category: string;
  published: YesNo;
  pinned: YesNo;
  pinOrder: number | null;
  title: string;
  english: boolean;
  titleEn: string;
  content: string;
  contentEn: string;
  summary: string;
  tag: string;
  name: string;
  email: string;
  phone: string;
  // Legal documents
  lawGroup: string;
  lawField: string;
  issuingAuthority: string;
  docNumber: string;
  issueDate: Dayjs | null;
  attachmentFileId?: string;
  /** Saved attachments still kept. */
  attachments: ContentFile[];
  // Not sent until [Register] / [Edit]: removed saved attachments, picked files and images.
  removedAttachments: ContentFile[];
  pendingAttachments: File[];
  thumbnailFileId?: string;
  pendingThumbnail?: File;
  imageFileId?: string;
  pendingImage?: File;
}

/** Design limits of the post text fields. */
const TITLE_MAX = 200;
const CONTENT_MAX = 2000;

type FieldErrors = Partial<Record<keyof FormState, string>>;

const getPublishOptions = () => [
  { value: 'Y', label: i18n.t('content.published') },
  { value: 'N', label: i18n.t('content.unpublished') },
];
const YES_NO = [
  { value: 'Y', label: 'Y' },
  { value: 'N', label: 'N' },
];

/** Content placeholders of the v0.8 popups that differ from "Enter the content.". */
const getContentPlaceholder = (): Record<string, string> => ({
  notice: i18n.t('content.enterTheNoticeContent'),
  news: i18n.t('content.enterTheNewsContent'),
});

function emptyForm(category: string): FormState {
  return {
    category,
    published: 'N',
    pinned: 'N',
    pinOrder: null,
    title: '',
    english: false,
    titleEn: '',
    content: '',
    contentEn: '',
    summary: '',
    tag: '',
    name: '',
    email: '',
    phone: '',
    lawGroup: '',
    lawField: '',
    issuingAuthority: '',
    docNumber: '',
    issueDate: null,
    attachments: [],
    removedAttachments: [],
    pendingAttachments: [],
  };
}

function toForm(detail: PostDetail): FormState {
  return {
    category: detail.category ?? '',
    published: detail.published === 'Y' ? 'Y' : 'N',
    pinned: detail.pinned === 'Y' ? 'Y' : 'N',
    pinOrder: detail.pinOrder ?? null,
    title: detail.title ?? '',
    // Design: checked on edit when Title (EN) exists.
    english: !!detail.titleEn,
    titleEn: detail.titleEn ?? '',
    content: detail.content ?? '',
    contentEn: detail.contentEn ?? '',
    summary: detail.summary ?? '',
    tag: detail.tag ?? '',
    name: detail.name ?? '',
    email: detail.email ?? '',
    phone: detail.phone ?? '',
    lawGroup: detail.lawGroup ?? '',
    lawField: detail.lawField ?? '',
    issuingAuthority: detail.issuingAuthority ?? '',
    docNumber: detail.docNumber ?? '',
    issueDate: detail.issueDate ? dayjs(detail.issueDate, 'DDMMYYYY') : null,
    attachmentFileId: detail.attachmentFileId ?? detail.attachments?.[0]?.fileUnqId,
    attachments: detail.attachments ?? [],
    removedAttachments: [],
    pendingAttachments: [],
    thumbnailFileId: detail.thumbnailFileId,
    imageFileId: detail.imageFileId,
  };
}

/** Equal for the edit check: dates by day, lists item by item (same file objects / ids), the rest strictly. */
function sameValue(a: unknown, b: unknown): boolean {
  if (dayjs.isDayjs(a) || dayjs.isDayjs(b)) {
    return dayjs.isDayjs(a) && dayjs.isDayjs(b) ? a.isSame(b, 'day') : a === b;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, i) => item === b[i]);
  }
  return a === b;
}

/** Fields of the form that differ from the post as it was loaded (picked / removed files count as changes). */
function changedFields(loaded: FormState, current: FormState): (keyof FormState)[] {
  return (Object.keys(current) as (keyof FormState)[]).filter((key) => {
    // The order means nothing while the post is not pinned (toggling Pin Y → N leaves 1 behind).
    if (key === 'pinOrder' && loaded.pinned !== 'Y' && current.pinned !== 'Y') return false;
    return !sameValue(loaded[key], current[key]);
  });
}

/**
 * Request body of create / update — the backend ignores keys a board does not know.
 * `files` are the file-group ids resolved on submit (after the picked files were uploaded).
 */
function buildBody(
  config: BoardConfig,
  form: FormState,
  isCreate: boolean,
  files: PostFileIds,
): Record<string, unknown> {
  const text = (value: string) => value.trim() || undefined;
  // Unchecked "Provide English" (or a board without it) saves no English text (design C02).
  const english = config.noEnglish ? true : form.english;
  const body: Record<string, unknown> = {
    title: form.title.trim(),
    content: form.content,
    titleEn: english ? text(form.titleEn) : undefined,
    contentEn: english ? form.contentEn || undefined : undefined,
    attachmentFileId: files.attachmentFileId,
    published: form.published,
  };
  if (config.category.kind !== 'none' || config.legal) {
    body[config.categoryKey ?? 'category'] = form.category;
  }
  if (config.hidePin) {
    // Pin hidden (News): never pinned, no order.
    body.pinned = 'N';
  } else if (config.pin) {
    body.pinned = form.pinned;
    body.pinOrder = form.pinned === 'Y' ? form.pinOrder : undefined;
  }
  if (config.summary) body.summary = text(form.summary);
  if (config.thumbnail) body.thumbnailFileId = files.thumbnailFileId;
  if (config.image) body.imageFileId = files.imageFileId;
  if (config.tag && (isCreate || !config.tag.createOnly))
    body[config.tag.requestKey] = text(form.tag);
  if (config.person) {
    body.name = text(form.name);
    body.email = text(form.email);
    body.phone = text(form.phone);
  }
  if (config.legal) {
    body.group = form.lawGroup || undefined;
    body.field = form.lawField || undefined;
    body.issuingAuthority = form.issuingAuthority || undefined;
    body.docNumber = form.docNumber.trim();
    body.issueDate = form.issueDate?.format(API_DATE_DMY);
    body.signer = text(form.name);
    body.description = text(form.summary);
  }
  return body;
}

/** One grid cell; `full` takes a row of its own. */
interface Cell {
  key: string;
  full?: boolean;
  node: (span: 1 | 'full') => ReactNode;
}

/** Pairs the half-width cells two per row; a half cell left alone runs to the end of its row. */
function renderCells(cells: Cell[]): ReactNode[] {
  const out: ReactNode[] = [];
  for (let i = 0; i < cells.length; i += 1) {
    const cell = cells[i];
    if (cell.full) {
      out.push(<Fragment key={cell.key}>{cell.node('full')}</Fragment>);
      continue;
    }
    const next = cells[i + 1];
    if (next && !next.full) {
      out.push(<Fragment key={cell.key}>{cell.node(1)}</Fragment>);
      out.push(<Fragment key={next.key}>{next.node(1)}</Fragment>);
      i += 1;
    } else {
      out.push(<Fragment key={cell.key}>{cell.node('full')}</Fragment>);
    }
  }
  return out;
}

export default function PostModal({
  config,
  pstNo,
  canWrite,
  initialCategory,
  categoryOptions,
  categoryLabel,
  legalOptions,
  onClose,
}: PostModalProps) {
  const { t } = useTranslation();
  const isCreate = pstNo === null;
  const { toast } = useNotify();
  const dialogs = useSysDialogs();
  const { category } = config;

  const { data: detail, isFetching } = usePost(config, pstNo);
  const savePost = useSavePost(config);
  const deletePosts = useDeletePosts(config);
  const commitFiles = useCommitPostFiles(config.fileBoard);

  // Legal documents start on the "Select document type" placeholder (design); other selects on their first option.
  const defaultCategory =
    category.kind === 'fixed'
      ? category.value
      : config.legal
        ? ''
        : (initialCategory ?? categoryOptions[0]?.value ?? '');
  const [form, setForm] = useState<FormState>(() => emptyForm(defaultCategory));
  const [errors, setErrors] = useState<FieldErrors>({});

  // Fill the form when the detail arrives — adjusted during render, not in an effect.
  const [loadedDetail, setLoadedDetail] = useState<PostDetail | undefined>(undefined);
  /** The post as loaded — compared with the form to know what an edit changed. */
  const [loadedForm, setLoadedForm] = useState<FormState | null>(null);
  if (detail && detail !== loadedDetail) {
    const loaded = toForm(detail);
    setLoadedDetail(detail);
    setForm(loaded);
    setLoadedForm(loaded);
  }

  // Every board: [Edit] waits for a change. One-call boards (News, Notice, Careers): what changed also decides the API.
  const changes = !isCreate && loadedForm ? changedFields(loadedForm, form) : [];
  const unchanged = !isCreate && changes.length === 0;
  const oneCallEdit = !isCreate && !!config.oneSaveCall;
  // Only the posting flag changed on a board that has PATCH /publish for it (Careers); `put` boards always use the PUT.
  const publishOnlyChange =
    config.statusMode !== 'put' &&
    changes.length > 0 &&
    changes.every((key) => key === 'published');

  // Options may arrive after the popup opened — give a new post its first category then.
  const [appliedDefaultCategory, setAppliedDefaultCategory] = useState(defaultCategory);
  if (defaultCategory !== appliedDefaultCategory) {
    setAppliedDefaultCategory(defaultCategory);
    if (isCreate && defaultCategory && !form.category)
      setForm({ ...form, category: defaultCategory });
  }

  /** Updates fields and clears their E01 message. */
  const patch = (values: Partial<FormState>) => {
    setForm((prev) => ({ ...prev, ...values }));
    setErrors((prev) => {
      const next = { ...prev };
      (Object.keys(values) as (keyof FormState)[]).forEach((key) => delete next[key]);
      return next;
    });
  };

  // Edit opens with every field enabled on every board — the backend's `contentEditable: false` (published) lock is
  // not applied; only a missing write permission disables the form.
  const statusDisabled = !canWrite;
  const fieldsDisabled = !canWrite;
  const showCategorySelect =
    (categoryOptions.length > 0 || !!config.legal) && category.kind !== 'fixed';
  // The category of a saved post can only change where the PUT carries it.
  const categoryDisabled =
    statusDisabled || (!isCreate && config.statusMode !== 'put' && !config.legal);
  const tagOptions = config.tag?.options?.map(({ value, label }) => ({ value, label: t(label) }));
  const tagEditable = !!config.tag && (isCreate || !config.tag.createOnly);
  const showPin = !!config.pin && !config.hidePin;
  const showEnglish = !config.noEnglish;
  const tagLabel = config.tag ? t(config.tag.label) : '';
  const titleLabel = t(
    config.titleLabel ?? (config.legal ? 'content.documentName' : 'common.title'),
  );

  const required = (field: string) => t('messages.sys.fieldRequired', { label: field });

  const validate = (): FieldErrors => {
    const found: FieldErrors = {};
    if (showCategorySelect && !form.category) found.category = required(categoryLabel);
    // About sections reject missing names or unsupported tag codes (CNT017).
    if (config.person && !form.name.trim()) found.name = required(t('messages.content.about.name'));
    if (config.tag && tagOptions && !tagOptions.some((option) => option.value === form.tag)) {
      found.tag = required(tagLabel);
    } else if (config.tag?.required && isCreate && config.tag.requestKey === 'sectionKey') {
      if (!/^[A-Z][A-Z0-9_]{1,49}$/.test(form.tag.trim())) {
        found.tag = t('messages.content.post.tagFormat', { label: t(config.tag.label) });
      }
    } else if (config.tag?.required && tagEditable && !form.tag.trim()) {
      found.tag = required(t(config.tag.label));
    }
    if (config.legal) {
      if (!form.lawGroup) found.lawGroup = required(t('messages.content.post.fields.group'));
      if (!form.lawField) found.lawField = required(t('messages.content.post.fields.field'));
      if (!form.issuingAuthority)
        found.issuingAuthority = required(t('messages.content.post.fields.issuingAgency'));
      if (!form.docNumber.trim())
        found.docNumber = required(t('messages.content.post.fields.docNumber'));
      if (!form.issueDate) found.issueDate = required(t('messages.content.post.fields.issueDate'));
    }
    if (showPin && form.pinned === 'Y' && !form.pinOrder)
      found.pinOrder = required(t('messages.content.post.fields.pinOrder'));
    if (!form.title.trim()) {
      found.title = required(
        config.titleLabel
          ? titleLabel
          : config.legal
            ? t('messages.content.post.fields.documentName')
            : t('messages.content.post.fields.title'),
      );
    }
    const hasContent = (value: string) =>
      config.richText ? hasRichContent(value) : !!value.trim();
    if (config.contentRequired && !hasContent(form.content))
      found.content = required(t('messages.content.post.fields.content'));
    if (showEnglish && form.english) {
      if (!form.titleEn.trim()) found.titleEn = required(t('messages.content.post.fields.titleEn'));
      if (!hasContent(form.contentEn))
        found.contentEn = required(t('messages.content.post.fields.contentEn'));
    }
    return found;
  };

  /** Sends one save request; toasts and closes on success. */
  const submit = async (variables: SavePostVariables) => {
    try {
      await savePost.mutateAsync(variables);
      toast.success(isCreate ? SYS_MESSAGES.created : SYS_MESSAGES.updated);
      onClose();
    } catch (error) {
      toast.warning(
        config.board === 'about'
          ? errorMessage(error, SYS_MESSAGES.saveFailed)
          : SYS_MESSAGES.saveFailed,
      );
    }
  };

  const save = async () => {
    // One-call edit, only the posting flag changed (Careers): PATCH /publish for this post alone (no PUT, no files).
    if (oneCallEdit && publishOnlyChange) {
      await submit({ pstNo, published: form.published });
      return;
    }
    // Files go up only now: the picked attachments as one array (→ the group's fileUnqId), then the images.
    let files: PostFileIds = {};
    try {
      const { attachments, ...ids } = await commitFiles.mutateAsync({
        attachmentFileId: form.attachmentFileId,
        keptAttachments: form.attachments,
        removedAttachments: form.removedAttachments,
        pendingAttachments: form.pendingAttachments,
        thumbnailFileId: form.thumbnailFileId,
        pendingThumbnail: form.pendingThumbnail,
        imageFileId: form.imageFileId,
        pendingImage: form.pendingImage,
      });
      files = ids;
      // Sent: a retry after a failed save must not upload / delete them again.
      patch({
        ...ids,
        attachments,
        removedAttachments: [],
        pendingAttachments: [],
        pendingThumbnail: undefined,
        pendingImage: undefined,
      });
    } catch {
      toast.warning(SYS_MESSAGES.saveFailed);
      return;
    }
    let variables: SavePostVariables;
    if (isCreate) {
      variables = { pstNo: null, body: buildBody(config, form, true, files) };
    } else if (oneCallEdit) {
      // One-call edit: PUT /{pstNo} alone — its body carries the posting status too.
      variables = { pstNo, body: buildBody(config, form, false, files) };
    } else {
      // PUT /{pstNo} (on `put` boards it also carries category, posting status and pin); `bulk` boards add PATCH /publish.
      variables = { pstNo, body: buildBody(config, form, false, files) };
      if (config.statusMode === 'bulk' && detail && detail.published !== form.published) {
        variables.published = form.published;
      }
    }
    await submit(variables);
  };

  const handleSubmit = () => {
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    // C02: English typed but "Provide English" unchecked.
    if (showEnglish && !form.english && (form.titleEn.trim() || form.contentEn.trim())) {
      dialogs.confirm({
        content: t('messages.content.post.englishDropped'),
        okText: t('messages.dialog.save'),
        onOk: save,
      });
      return;
    }
    void save();
  };

  const handleDelete = () => {
    if (!pstNo) return;
    dialogs.confirm({
      content: t('messages.content.post.confirmDelete'),
      okText: SYS_DIALOG_LABELS.delete,
      danger: true,
      onOk: async () => {
        try {
          await deletePosts.mutateAsync([pstNo]);
          toast.success(SYS_MESSAGES.deleted);
          onClose();
        } catch {
          toast.warning(SYS_MESSAGES.deleteFailed);
        }
      },
    });
  };

  const legalSelect = (
    label: string,
    key: 'lawGroup' | 'lawField' | 'issuingAuthority',
    options: LegalOptions['groups'] | undefined,
    placeholder: string,
  ): Cell => ({
    key,
    node: (span) => (
      <SysField label={label} required span={span} error={errors[key]}>
        <AppSelect
          className={styles.fullWidth}
          placeholder={placeholder}
          value={form[key] || undefined}
          disabled={fieldsDisabled}
          onChange={(value) => patch({ [key]: String(value ?? '') })}
          options={(options ?? []).map((o) => ({ value: o.code, label: o.name }))}
        />
      </SysField>
    ),
  });

  // ── Status rows (paired two per row) ─────────────────────────────────────
  const publishCell: Cell = {
    key: 'published',
    node: (span) => (
      <SysField label={t('content.publishStatus')} required span={span}>
        <AppRadio.Group
          value={form.published}
          disabled={statusDisabled}
          onChange={(e) => patch({ published: e.target.value as YesNo })}
          options={getPublishOptions()}
        />
      </SysField>
    ),
  };
  const categoryCell: Cell = {
    key: 'category',
    node: (span) => (
      <SysField label={categoryLabel} required span={span} error={errors.category}>
        <AppSelect
          className={styles.fullWidth}
          placeholder={t('content.selectItem', { name: categoryLabel.toLowerCase() })}
          value={form.category || undefined}
          disabled={categoryDisabled}
          onChange={(value) => patch({ category: String(value ?? '') })}
          options={categoryOptions}
        />
      </SysField>
    ),
  };
  const tagCell: Cell = {
    key: 'tag',
    node: (span) => (
      <SysField label={tagLabel} required={config.tag?.required} span={span} error={errors.tag}>
        {config.tag && tagOptions ? (
          <AppSelect
            aria-label={tagLabel}
            className={styles.fullWidth}
            value={form.tag || undefined}
            options={tagOptions}
            disabled={fieldsDisabled || !tagEditable}
            onChange={(value) => patch({ tag: value })}
          />
        ) : (
          <TextInput
            placeholder={
              config.tag?.requestKey === 'docNumber'
                ? t('content.enterTheDocumentNumber')
                : t('content.enterItem', { name: tagLabel.toLowerCase() })
            }
            value={form.tag}
            maxLength={
              config.tag?.requestKey === 'sectionKey'
                ? 50
                : config.tag?.requestKey === 'docNumber'
                  ? 50
                  : 1000
            }
            disabled={fieldsDisabled || !tagEditable}
            onChange={(e) =>
              patch({
                tag:
                  config.tag?.requestKey === 'sectionKey'
                    ? e.target.value.toUpperCase()
                    : e.target.value,
              })
            }
          />
        )}
      </SysField>
    ),
  };
  const pinCells: Cell[] = [
    {
      key: 'pinned',
      node: (span) => (
        <SysField label={t('content.pinToTop')} span={span}>
          <AppSelect
            className={styles.fullWidth}
            value={form.pinned}
            disabled={statusDisabled}
            // Design: the order starts at 1 (top priority) when a post is pinned.
            onChange={(value) => {
              const pinned = value === 'Y' ? 'Y' : 'N';
              patch({ pinned, pinOrder: pinned === 'Y' ? (form.pinOrder ?? 1) : form.pinOrder });
            }}
            options={YES_NO}
          />
        </SysField>
      ),
    },
    {
      key: 'pinOrder',
      node: (span) => (
        <SysField label={t('content.pinToTopOrder')} span={span} error={errors.pinOrder}>
          <Spinbox
            className={styles.fullWidth}
            value={form.pinned === 'Y' ? form.pinOrder : 1}
            min={1}
            max={5}
            precision={0}
            stepOnly
            disabled={statusDisabled || form.pinned !== 'Y'}
            onChange={(pinOrder) => patch({ pinOrder })}
          />
        </SysField>
      ),
    },
  ];
  const thumbnailCell: Cell = {
    key: 'thumbnail',
    node: (span) => (
      <SysField label={t('content.thumbnail')} span={span}>
        <ThumbnailField
          board={config.fileBoard}
          fileUnqId={form.thumbnailFileId}
          pending={form.pendingThumbnail}
          disabled={fieldsDisabled}
          onPick={(pendingThumbnail) => patch({ pendingThumbnail })}
        />
      </SysField>
    ),
  };

  const cells: Cell[] = [];
  if (config.legal) {
    cells.push(publishCell, categoryCell);
    cells.push(
      legalSelect(t('content.group'), 'lawGroup', legalOptions?.groups, t('common.selectGroup')),
    );
    cells.push(
      legalSelect(t('content.field'), 'lawField', legalOptions?.fields, t('content.selectField')),
    );
    cells.push(
      legalSelect(
        t('content.issuingAgency'),
        'issuingAuthority',
        legalOptions?.issuingAuthorities,
        t('content.selectIssuingAgency'),
      ),
    );
    cells.push({
      key: 'docNumber',
      node: (span) => (
        <SysField label={t('content.numberSymbol')} required span={span} error={errors.docNumber}>
          <TextInput
            placeholder={t('content.enterTheNumberSymbol')}
            value={form.docNumber}
            maxLength={50}
            disabled={fieldsDisabled}
            onChange={(e) => patch({ docNumber: e.target.value })}
          />
        </SysField>
      ),
    });
    cells.push({
      key: 'issueDate',
      node: (span) => (
        <SysField label={t('content.issueDate')} required span={span} error={errors.issueDate}>
          <AppDatePicker
            className={styles.fullWidth}
            format={SYS_DATE_FORMAT}
            placeholder="DD-MM-YYYY"
            value={form.issueDate}
            disabled={fieldsDisabled}
            onChange={(issueDate) => patch({ issueDate })}
          />
        </SysField>
      ),
    });
    cells.push({
      key: 'signer',
      node: (span) => (
        <SysField label={t('content.signer')} span={span}>
          <TextInput
            placeholder={t('content.enterTheSigner')}
            value={form.name}
            maxLength={100}
            disabled={fieldsDisabled}
            onChange={(e) => patch({ name: e.target.value })}
          />
        </SysField>
      ),
    });
  } else {
    // Design order: NPL [Publish | Document No.] [Pin | Order]; Notice [Document No. | Pin] [Publish | Order];
    // News [Publish | Thumbnail]; Careers [Publish] [Pin | Order].
    if (config.tag?.first && showPin) {
      cells.push(tagCell, pinCells[0], publishCell, pinCells[1]);
    } else if (showCategorySelect && showPin) {
      cells.push(categoryCell, pinCells[0], publishCell, pinCells[1]);
    } else {
      cells.push(publishCell);
      if (showCategorySelect) cells.push(categoryCell);
      if (config.tag) cells.push(tagCell);
      if (config.thumbnail) cells.push(thumbnailCell);
      if (showPin) {
        // Keep Pin / Order together on one row.
        if (cells.length % 2 === 1)
          cells[cells.length - 1] = { ...cells[cells.length - 1], full: true };
        cells.push(...pinCells);
      }
    }
    if (showCategorySelect && showPin && config.tag) cells.push(tagCell);
    if (showCategorySelect && showPin && config.thumbnail) cells.push(thumbnailCell);
    if (config.person) {
      (['name', 'email', 'phone'] as const).forEach((key) => {
        const label =
          key === 'name'
            ? t('messages.content.about.name')
            : key === 'email'
              ? t('common.email')
              : t('content.phone');
        cells.push({
          key,
          node: (span) => (
            <SysField label={label} required={key === 'name'} error={errors[key]} span={span}>
              <TextInput
                aria-label={label}
                value={form[key]}
                maxLength={key === 'name' ? 100 : 256}
                disabled={fieldsDisabled}
                onChange={(e) => patch({ [key]: e.target.value })}
              />
            </SysField>
          ),
        });
      });
    }
    if (config.image) {
      cells.push({
        key: 'image',
        full: true,
        node: (span) => (
          <SysField label={t('content.image')} span={span}>
            <ImageField
              fileUnqId={form.imageFileId}
              pending={form.pendingImage}
              disabled={fieldsDisabled}
              onPick={(pendingImage) => patch({ pendingImage })}
              onRemove={() =>
                patch(form.pendingImage ? { pendingImage: undefined } : { imageFileId: undefined })
              }
            />
          </SysField>
        ),
      });
    }
  }

  // ── Content rows (one per row) ───────────────────────────────────────────
  cells.push({
    key: 'title',
    full: true,
    node: (span) => (
      <SysField label={titleLabel} required span={span} error={errors.title}>
        <TextInput
          aria-label={config.titleLabel ? titleLabel : undefined}
          placeholder={
            config.board === 'about'
              ? undefined
              : config.legal
                ? t('content.enterTheDocumentName')
                : t('content.enterTheTitle')
          }
          value={form.title}
          maxLength={TITLE_MAX}
          disabled={fieldsDisabled}
          onChange={(e) => patch({ title: e.target.value })}
        />
      </SysField>
    ),
  });
  if (config.summary && !config.hideSummary) {
    cells.push({
      key: 'summary',
      full: true,
      node: (span) => (
        <SysField label={t('content.summary')} span={span}>
          <TextArea
            rows={2}
            value={form.summary}
            disabled={fieldsDisabled}
            onChange={(e) => patch({ summary: e.target.value })}
          />
        </SysField>
      ),
    });
  }
  cells.push({
    key: 'content',
    full: true,
    node: (span) => (
      <SysField
        label={t('common.content')}
        required={config.contentRequired}
        span={span}
        error={errors.content}
      >
        {config.richText ? (
          <RichTextEditor
            validateImageUrls
            value={form.content}
            placeholder={getContentPlaceholder()[config.id] ?? t('content.enterTheContent')}
            disabled={fieldsDisabled}
            invalid={!!errors.content}
            ariaLabel={t('common.content')}
            maxLength={CONTENT_MAX}
            onChange={(content) => patch({ content })}
          />
        ) : (
          <TextArea
            className={styles.editor}
            rows={10}
            placeholder={t('content.enterTheContent')}
            value={form.content}
            maxLength={CONTENT_MAX}
            disabled={fieldsDisabled}
            onChange={(e) => patch({ content: e.target.value })}
          />
        )}
      </SysField>
    ),
  });
  if (showEnglish) {
    const englishDisabled = fieldsDisabled || !form.english;
    cells.push(
      {
        key: 'english',
        full: true,
        node: (span) => (
          <SysField label={t('content.provideEnglish')} span={span}>
            <AppCheckbox
              checked={form.english}
              disabled={fieldsDisabled}
              onChange={(e) =>
                patch({
                  english: e.target.checked,
                  titleEn: form.titleEn,
                  contentEn: form.contentEn,
                })
              }
            >
              {t('content.provideEnglish')}
            </AppCheckbox>
          </SysField>
        ),
      },
      {
        key: 'titleEn',
        full: true,
        node: (span) => (
          <SysField
            label={t('content.titleEn')}
            required={form.english}
            span={span}
            error={errors.titleEn}
          >
            <TextInput
              placeholder={t('content.enterTheTitle')}
              value={form.titleEn}
              maxLength={TITLE_MAX}
              disabled={englishDisabled}
              onChange={(e) => patch({ titleEn: e.target.value })}
            />
          </SysField>
        ),
      },
      {
        key: 'contentEn',
        full: true,
        node: (span) => (
          <SysField
            label={t('common.contentEn')}
            required={form.english}
            span={span}
            error={errors.contentEn}
          >
            {config.richText ? (
              <RichTextEditor
                validateImageUrls
                value={form.contentEn}
                placeholder={t('content.enterTheContent')}
                disabled={englishDisabled}
                invalid={!!errors.contentEn}
                ariaLabel={t('common.contentEn')}
                maxLength={CONTENT_MAX}
                onChange={(contentEn) => patch({ contentEn })}
              />
            ) : (
              <TextArea
                className={styles.editor}
                rows={10}
                placeholder={t('content.enterTheContent')}
                value={form.contentEn}
                maxLength={CONTENT_MAX}
                disabled={englishDisabled}
                onChange={(e) => patch({ contentEn: e.target.value })}
              />
            )}
          </SysField>
        ),
      },
    );
  }

  const title = t(isCreate ? 'content.registerItem' : 'content.editItem', {
    name: t(config.itemName),
  });

  return (
    <SysFormModal
      open
      width={1200}
      title={title}
      onCancel={onClose}
      onSubmit={canWrite ? handleSubmit : undefined}
      submitText={isCreate ? t('common.register') : t('common.edit')}
      submitting={commitFiles.isPending || savePost.isPending}
      // One-call edit: nothing changed yet (also right after opening) → nothing to save.
      submitDisabled={isFetching || unchanged}
      leftActions={
        !isCreate && canWrite ? (
          <SysButton
            look="danger"
            disabled={deletePosts.isPending || isFetching}
            onClick={handleDelete}
          >
            {t('common.delete')}
          </SysButton>
        ) : undefined
      }
    >
      <LoadingSpinner spinning={isFetching}>
        <SysFieldGrid columns={2}>{renderCells(cells)}</SysFieldGrid>
        <AttachmentSection
          singleFilePick={config.singleFilePick}
          files={form.attachments}
          pending={form.pendingAttachments}
          disabled={fieldsDisabled}
          onRemoveSaved={(file) =>
            patch({
              attachments: form.attachments.filter((f) => f.fileSeq !== file.fileSeq),
              removedAttachments: [...form.removedAttachments, file],
            })
          }
          onPendingChange={(pendingAttachments) => patch({ pendingAttachments })}
        />
      </LoadingSpinner>
    </SysFormModal>
  );
}
