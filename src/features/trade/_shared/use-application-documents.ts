import { useState } from 'react';
import type { TradeAppKind, TradeApplicationDetail, YesNo } from '@/api/trade/trade-api';
import { text } from './application-display';

type Checklist = NonNullable<TradeApplicationDetail['documents']>;

// Registration has no saved checklist until the application is created.
const draft: Checklist = [
  { docTypCd: 'APLY_FORM', reqYn: 'Y' },
  { docTypCd: 'TRGT_DOC', reqYn: 'N' },
];
const TRANSLATED = new Set(draft.map((doc) => doc.docTypCd));
/** Where the names of the checklist documents are, per kind. */
const LABELS: Partial<Record<TradeAppKind, string>> = {
  consulting: 'trade.consultingApplication.documents',
  purchase: 'trade.purchaseApplication.documents',
};

/** Received Documents and Supplement Request of the Document Check block. */
export function useApplicationDocuments(kind: TradeAppKind, detail?: TradeApplicationDetail) {
  const rows = detail?.documents?.length ? detail.documents : draft;
  const types = rows.map((doc) => ({
    docTypCd: doc.docTypCd,
    label:
      LABELS[kind] && TRANSLATED.has(doc.docTypCd)
        ? text(`${LABELS[kind]}.${doc.docTypCd}`)
        : doc.docTypNm || doc.docTypCd,
  }));
  const [received, setReceived] = useState<ReadonlySet<string>>(
    () => new Set(rows.filter((doc) => doc.rcvYn === 'Y').map((doc) => doc.docTypCd)),
  );
  const [note, setNote] = useState(detail?.msngDcmntCn ?? '');

  const toggle = (docTypCd: string, checked: boolean) =>
    setReceived((prev) => {
      const next = new Set(prev);
      if (checked) next.add(docTypCd);
      else next.delete(docTypCd);
      return next;
    });

  const clear = () => {
    setReceived(new Set());
    setNote('');
  };

  /** Body of the document check for a stored checklist. */
  function prepare(checklist: Checklist) {
    const documents = checklist.map(({ docTypCd }) => ({
      docTypCd,
      rcvYn: (received.has(docTypCd) ? 'Y' : 'N') as YesNo,
    }));
    const missing = checklist.filter(
      (doc) => doc.reqYn !== 'N' && !received.has(doc.docTypCd),
    ).length;
    const complete = missing === 0;
    return {
      missing,
      request: {
        complete,
        missingNote: complete ? undefined : note.trim() || undefined,
        documents,
      },
    };
  }

  const { missing, request } = prepare(rows);
  const changed =
    rows.some((doc) => received.has(doc.docTypCd) !== (doc.rcvYn === 'Y')) ||
    (!request.complete && note.trim() !== (detail?.msngDcmntCn ?? '').trim());

  return { types, received, toggle, note, setNote, clear, changed, missing, request, prepare };
}
