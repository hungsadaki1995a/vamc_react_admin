import AppCheckbox from '@/components/inputs/AppCheckbox';
import TextArea from '@/components/inputs/TextArea';
import { Field } from './ConsultingFields';
import type { useConsultingDocuments } from './use-consulting-documents';
import s from './register.module.scss';

export default function ConsultingDocuments({
  state,
  disabled = false,
}: {
  state: ReturnType<typeof useConsultingDocuments>;
  disabled?: boolean;
}) {
  const { types, checked, setChecked, note, setNote, request } = state;
  return (
    <div className={s.grid}>
      <Field label="Received Documents">
        <div className={s.checks}>
          {types.map((doc, i) => (
            <AppCheckbox
              key={doc.docTypCd}
              disabled={disabled}
              checked={checked[i]}
              onChange={(ev) => {
                const value = ev.target.checked;
                setChecked((prev) => prev.map((current, index) => (index === i ? value : current)));
              }}
            >
              {doc.label}
            </AppCheckbox>
          ))}
        </div>
      </Field>
      {!request.complete && (
        <Field label="Supplement Request">
          <TextArea
            aria-label="Supplement Request"
            readOnly={disabled}
            rows={2}
            value={note}
            maxLength={1000}
            onChange={(ev) => setNote(ev.target.value)}
            placeholder="Enter missing documents and what to supplement (maximum 1000 characters)"
          />
          <div className={s.supplementCount}>{note.length}/1000</div>
        </Field>
      )}
    </div>
  );
}
