import { useState } from 'react';
import type { TradeApplicationDetail, YesNo } from '@/api/trade/trade-api';

type Checklist = NonNullable<TradeApplicationDetail['documents']>;
const labels: Record<string, string> = {
  APLY_FORM: 'Consulting Request (signed)',
  TRGT_DOC: 'Target Customer Documents',
};

// Registration has no saved checklist until the application is created.
const draft: Checklist = Object.keys(labels).map((docTypCd) => ({ docTypCd }));

export function useConsultingDocuments(detail?: TradeApplicationDetail) {
  const rows = detail?.documents?.length ? detail.documents : draft;
  const types = rows.map((doc) => ({
    docTypCd: doc.docTypCd,
    label: labels[doc.docTypCd] || doc.docTypNm || doc.docTypCd,
  }));
  const [checked, setChecked] = useState(() => rows.map((doc) => doc.rcvYn === 'Y'));
  const [note, setNote] = useState(detail?.msngDcmntCn ?? '');
  const received = new Map(rows.map((doc, i) => [doc.docTypCd, checked[i]]));

  function prepare(checklist: Checklist) {
    const documents = checklist.map<{docTypCd:string;rcvYn:YesNo}>(({ docTypCd, rcvYn }) => ({
      docTypCd,
      rcvYn: (received.get(docTypCd) ?? (rcvYn === 'Y')) ? 'Y' : 'N',
    }));
    const missing = checklist.filter(
      (doc, i) => doc.reqYn !== 'N' && documents[i].rcvYn !== 'Y',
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
    rows.some((doc, i) => checked[i] !== (doc.rcvYn === 'Y')) ||
    (!request.complete && note.trim() !== (detail?.msngDcmntCn ?? '').trim());
  return { types, checked, setChecked, note, setNote, changed, missing, request, prepare };
}
