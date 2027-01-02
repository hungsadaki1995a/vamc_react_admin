import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import AppCheckbox from '@/components/inputs/AppCheckbox';
import AppRadio from '@/components/inputs/AppRadio';
import Spinbox from '@/components/inputs/Spinbox';
import TextInput from '@/components/inputs/TextInput';
import { useNotify } from '@/hooks/use-notify';
import { ApiError } from '@/lib/api/error';
import RichTextEditor from '@/features/content/_shared/RichTextEditor';
import { hasRichContent } from '../_shared/content-validation';
import { SysButton } from '@/components/common/sys-ui/SysListUi';
import { SysField, SysFieldGrid, SysFormModal } from '@/components/common/sys-ui/SysFormUi';
import type { FaqItem } from './faq.types';
import { useFaqDetail, usePublishedFaqCount, useSaveFaq } from './use-faq-detail';
import { DEFAULT_FAQ_CATEGORY, useDeleteFaqs } from './use-faqs';
import { useFaqCategories } from './use-faq-categories';
import styles from './faq-detail-modal.module.scss';

// FAQ Management - Register / Edit (VPA070500P01).
// Register: [Cancel] [Register]; Edit: [Delete] … [Cancel] [Edit]. No Category field (as the design), but the API
// still needs one: an edit keeps the stored category, a new FAQ gets the first FAQ_CTGRY_CD code.
// Published FAQs stay editable. Display Order: spin box only (no typing), 1..published FAQs of the category
// (+1 when this FAQ is not yet among them); new FAQs start at 1. Answers use the rich-text editor (HTML).
// Edit saves with one PUT /{pstNo} (text + status + order); [Edit] stays disabled until a value changes.

const QUESTION_MAX = 1000;

interface FaqDetailModalProps {
  canWrite: boolean;
  visible: boolean;
  mode: 'create' | 'detail';
  faq: FaqItem | null;
  onClose: () => void;
}

type Field = 'question' | 'answer' | 'questionEn' | 'answerEn';
type Errors = Partial<Record<Field, string>>;

interface FormSnapshot {
  published: 'Y' | 'N';
  displayOrder: number;
  question: string;
  answer: string;
  provideEn: boolean;
  questionEn: string;
  answerEn: string;
}

/** Same values as saved: trimmed questions, order only when published, English only when provided. */
function sameForm(a: FormSnapshot, b: FormSnapshot): boolean {
  return (
    a.published === b.published &&
    (a.published !== 'Y' || a.displayOrder === b.displayOrder) &&
    a.question.trim() === b.question.trim() &&
    a.answer === b.answer &&
    a.provideEn === b.provideEn &&
    (!a.provideEn || (a.questionEn.trim() === b.questionEn.trim() && a.answerEn === b.answerEn))
  );
}

export default function FaqDetailModal({
  visible,
  mode,
  faq,
  canWrite,
  onClose,
}: FaqDetailModalProps) {
  const { t } = useTranslation();
  const { toast, dialog } = useNotify();
  const isCreate = mode === 'create';
  const pstNo = !isCreate ? faq?.pstNo || faq?.id : undefined;

  const { data: detail, isLoading } = useFaqDetail(visible ? pstNo : undefined, {
    enabled: visible && !isCreate && Boolean(pstNo),
  });

  const categoryOptions = useFaqCategories();
  const category = isCreate
    ? categoryOptions[0]?.value || DEFAULT_FAQ_CATEGORY
    : detail?.category || faq?.category || DEFAULT_FAQ_CATEGORY;
  const [published, setPublished] = useState<'Y' | 'N'>('N');
  const [displayOrder, setDisplayOrder] = useState(1);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [provideEn, setProvideEn] = useState(false);
  const [questionEn, setQuestionEn] = useState('');
  const [answerEn, setAnswerEn] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  /** Values the edit form was filled with — [Edit] stays disabled until one of them changes. */
  const [loaded, setLoaded] = useState<FormSnapshot | null>(null);
  const saveFaq = useSaveFaq();
  const deleteFaqs = useDeleteFaqs();

  // (Re)fill the form whenever the popup opens or its source data changes — adjusted during render, not in an effect.
  const formSource = [visible, isCreate, detail, faq];
  const [syncedSource, setSyncedSource] = useState<unknown[]>([]);
  if (formSource.some((value, index) => value !== syncedSource[index])) {
    setSyncedSource(formSource);
    setErrors({});
    if (visible && isCreate) {
      setPublished('N');
      setDisplayOrder(1);
      setQuestion('');
      setAnswer('');
      setProvideEn(false);
      setQuestionEn('');
      setAnswerEn('');
      setLoaded(null);
    } else if (visible) {
      const titleEn = detail?.titleEn || faq?.titleEn || '';
      const values: FormSnapshot = {
        published: (detail?.published || faq?.published) === 'Y' ? 'Y' : 'N',
        displayOrder: detail?.displayOrder ?? faq?.displayOrder ?? 1,
        question: detail?.title || faq?.title || '',
        answer: detail?.content || faq?.content || '',
        // Design: checked on edit when Question (EN) exists.
        provideEn: Boolean(titleEn),
        questionEn: titleEn,
        answerEn: detail?.contentEn || faq?.contentEn || '',
      };
      setPublished(values.published);
      setDisplayOrder(values.displayOrder);
      setQuestion(values.question);
      setAnswer(values.answer);
      setProvideEn(values.provideEn);
      setQuestionEn(values.questionEn);
      setAnswerEn(values.answerEn);
      setLoaded(values);
    }
  }

  // Range of the order: published FAQs of the FAQ's category, plus this FAQ when it is not among them yet.
  const detailMax = isCreate ? undefined : detail?.displayOrderMax;
  const needsCount = canWrite && published === 'Y' && detailMax == null;
  const publishedCount = usePublishedFaqCount(category, visible && !isLoading && needsCount);
  if (!visible) return null;

  const countedAlready = !isCreate && detail?.published === 'Y' && detail?.category === category;
  const maxOrder = Math.max(1, detailMax ?? (publishedCount.data ?? 0) + (countedAlready ? 0 : 1));
  const orderValue = canWrite ? Math.min(displayOrder, maxOrder) : displayOrder;
  const busy = saveFaq.isPending || deleteFaqs.isPending;
  // Edit: nothing to save until a value differs from the loaded one (compared as it would be saved).
  const unchanged =
    !isCreate &&
    (isLoading ||
      (loaded !== null &&
        sameForm(
          // Clamped like the spin box, so the order does not count as changed while the range is loading.
          { ...loaded, displayOrder: Math.min(loaded.displayOrder, maxOrder) },
          {
            published,
            displayOrder: orderValue,
            question,
            answer,
            provideEn,
            questionEn,
            answerEn,
          },
        )));

  const clearError = (field: Field) => {
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const validate = (): boolean => {
    const next: Errors = {};
    const required = (field: string) => t('messages.sys.fieldRequired', { label: field });
    if (!question.trim()) next.question = required(t('messages.content.faq.fields.question'));
    if (!hasRichContent(answer)) next.answer = required(t('messages.content.faq.fields.answer'));
    if (provideEn && !questionEn.trim())
      next.questionEn = required(t('messages.content.faq.fields.questionEn'));
    if (provideEn && !hasRichContent(answerEn))
      next.answerEn = required(t('messages.content.faq.fields.answerEn'));
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const save = async () => {
    try {
      await saveFaq.mutateAsync({
        pstNo: isCreate ? null : String(pstNo),
        category,
        published,
        displayOrder: orderValue,
        content: {
          question: question.trim(),
          answer,
          // Unchecked: English is not saved (cleared on edit).
          questionEn: provideEn ? questionEn.trim() : undefined,
          answerEn: provideEn ? answerEn : undefined,
        },
      });
    } catch (err) {
      toast.error(ApiError.from(err).message);
      return;
    }
    toast.success(
      isCreate ? t('messages.content.faq.registered') : t('messages.content.faq.updated'),
    );
    onClose();
  };

  const handleSubmit = () => {
    if (!validate()) return;
    const englishEntered = Boolean(questionEn.trim() || answerEn);
    if (!provideEn && englishEntered) {
      dialog.confirm({
        content: t('messages.content.faq.englishDropped'),
        okText: t('messages.dialog.save'),
        cancelText: t('messages.dialog.cancel'),
        onOk: save,
      });
      return;
    }
    void save();
  };

  const handleDelete = () => {
    if (!pstNo) return;
    dialog.confirm({
      content: t('messages.content.faq.confirmDelete'),
      okText: t('messages.dialog.delete'),
      cancelText: t('messages.dialog.cancel'),
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await deleteFaqs.mutateAsync([String(pstNo)]);
        } catch (err) {
          toast.error(ApiError.from(err).message);
          return;
        }
        toast.success(t('messages.content.faq.deleted'));
        onClose();
      },
    });
  };

  return (
    <SysFormModal
      open
      title={isCreate ? t('content.registerFaq') : t('content.editFaq')}
      width={1200}
      onCancel={onClose}
      onSubmit={canWrite ? handleSubmit : undefined}
      submitText={isCreate ? t('common.register') : t('common.edit')}
      submitting={saveFaq.isPending}
      submitDisabled={
        busy ||
        unchanged ||
        (needsCount && (publishedCount.isFetching || !publishedCount.isSuccess))
      }
      leftActions={
        isCreate || !canWrite ? undefined : (
          <SysButton
            look="danger"
            onClick={handleDelete}
            loading={deleteFaqs.isPending}
            disabled={busy}
          >
            {t('common.delete')}
          </SysButton>
        )
      }
    >
      <LoadingSpinner spinning={isLoading}>
        <SysFieldGrid columns={2}>
          <SysField label={t('content.publishStatus')} required>
            <AppRadio.Group
              disabled={!canWrite}
              value={published}
              onChange={(e) => setPublished(e.target.value)}
            >
              <AppRadio value="Y">{t('content.published')}</AppRadio>
              <AppRadio value="N">{t('content.unpublished')}</AppRadio>
            </AppRadio.Group>
          </SysField>
          <SysField label={t('content.displayOrder')}>
            {/* Arrows only (design: read only input). Unpublished FAQs have no display order. */}
            <Spinbox
              aria-label={t('content.displayOrder')}
              value={orderValue}
              min={1}
              max={canWrite ? maxOrder : undefined}
              precision={0}
              stepOnly={canWrite && published === 'Y'}
              disabled={!canWrite || published !== 'Y'}
              onChange={(value) => setDisplayOrder(Math.min(Math.max(value ?? 1, 1), maxOrder))}
            />
          </SysField>
          <SysField label={t('content.question')} required span="full" error={errors.question}>
            <TextInput
              placeholder={t('content.enterTheQuestion')}
              maxLength={QUESTION_MAX}
              disabled={!canWrite}
              value={question}
              onChange={(e) => {
                setQuestion(e.target.value);
                clearError('question');
              }}
            />
          </SysField>
          <SysField label={t('content.answer')} required span="full" error={errors.answer}>
            <div className={styles.editor}>
              <RichTextEditor
                validateImageUrls
                ariaLabel={t('content.answer')}
                disabled={!canWrite}
                placeholder={t('content.enterTheAnswer')}
                invalid={Boolean(errors.answer)}
                value={answer}
                onChange={(html) => {
                  setAnswer(html);
                  clearError('answer');
                }}
              />
            </div>
          </SysField>
          <SysField label={t('content.provideEnglish')} span="full">
            <AppCheckbox
              disabled={!canWrite}
              checked={provideEn}
              onChange={(e) => {
                setProvideEn(e.target.checked);
                if (!e.target.checked)
                  setErrors((prev) => ({ ...prev, questionEn: undefined, answerEn: undefined }));
              }}
            >
              {t('content.provideEnglish')}
            </AppCheckbox>
          </SysField>
          <SysField
            label={t('content.questionEn')}
            required={provideEn}
            span="full"
            error={errors.questionEn}
          >
            <TextInput
              placeholder={t('content.enterTheQuestion')}
              disabled={!canWrite || !provideEn}
              maxLength={QUESTION_MAX}
              value={questionEn}
              onChange={(e) => {
                setQuestionEn(e.target.value);
                clearError('questionEn');
              }}
            />
          </SysField>
          <SysField
            label={t('content.answerEn')}
            required={provideEn}
            span="full"
            error={errors.answerEn}
          >
            <div className={styles.editor}>
              <RichTextEditor
                validateImageUrls
                ariaLabel={t('content.answerEn')}
                placeholder={t('content.enterTheAnswer')}
                disabled={!canWrite || !provideEn}
                invalid={Boolean(errors.answerEn)}
                value={answerEn}
                onChange={(html) => {
                  setAnswerEn(html);
                  clearError('answerEn');
                }}
              />
            </div>
          </SysField>
        </SysFieldGrid>
      </LoadingSpinner>
    </SysFormModal>
  );
}
