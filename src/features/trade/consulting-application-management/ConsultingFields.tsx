import type { ReactNode } from 'react';
import { SearchOutlined, CloseOutlined } from '@ant-design/icons';
import s from './register.module.scss';
export function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={s.field}>
      <div className={s.label}>
        {label}
        {required && <span> *</span>}
      </div>
      <div className={s.control}>{children}</div>
    </div>
  );
}
export function Lookup({
  placeholder,
  value,
  onOpen,
  onClear,
}: {
  placeholder: string;
  value?: string;
  onOpen: () => void;
  onClear?: () => void;
}) {
  return (
    <div className={s.lookup}>
      <button type="button" onClick={onOpen}>
        {value || <span>{placeholder}</span>}
        <SearchOutlined />
      </button>
      {value && onClear && (
        <button type="button" aria-label={'Clear ' + placeholder} onClick={onClear}>
          <CloseOutlined />
        </button>
      )}
    </div>
  );
}
