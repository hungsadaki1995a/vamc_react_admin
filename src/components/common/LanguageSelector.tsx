import { useState } from 'react';
import { GlobalOutlined } from '@ant-design/icons';
import { Dropdown } from 'antd';
import { flagUkRound, flagVnRound, chevronDown, chevronUp } from '@/assets/images';
import { useLocaleStore, type LocaleKey } from '@/stores/locale-store';
import type { LanguageSelectorProps } from '@/types/language-selector';
import { LOCALE_OPTIONS, getLocaleShortLabel } from '@/utils/locale-storage';

const FLAG_ICON_MAP: Partial<Record<LocaleKey, string>> = {
  en: flagUkRound,
  vn: flagVnRound,
};

/** Check mark from the design system (16/check), drawn with currentColor so it follows the text color. */
function CheckIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M12.0605 4.74751C12.2948 4.51319 12.6748 4.51321 12.9091 4.74751C13.143 4.98174 13.143 5.36094 12.9091 5.59517L7.25288 11.2524C7.14036 11.3649 6.98722 11.4282 6.82808 11.4282C6.66907 11.4281 6.5167 11.3648 6.40425 11.2524L3.57613 8.42427C3.34181 8.18996 3.34181 7.80995 3.57613 7.57564C3.8104 7.34154 4.18951 7.34154 4.42378 7.57564L6.82808 9.97896L12.0605 4.74751Z"
        fill="currentColor"
      />
    </svg>
  );
}

function LocaleFlag({ locale, size }: { locale: LocaleKey; size: 'sm' | 'md' }) {
  const src = FLAG_ICON_MAP[locale];
  const sizeClass = size === 'sm' ? 'w-5 h-5' : 'w-6 h-6';

  if (src) {
    return (
      <img
        src={src}
        alt=""
        aria-hidden="true"
        className={`${sizeClass} rounded-full object-cover shrink-0`}
      />
    );
  }

  return (
    <span
      className={`${sizeClass} rounded-full inline-flex items-center justify-center bg-bg-secondary text-text-tertiary shrink-0`}
    >
      <GlobalOutlined className="text-xs" />
    </span>
  );
}

/**
 * Dropdown selector for switching the active UI locale.
 * Matches "Language Dropdown" in the VNPL Admin Design System (Figma 34252:5248).
 */
export default function LanguageSelector({ className }: LanguageSelectorProps) {
  const { locale, setLocale } = useLocaleStore();
  const [open, setOpen] = useState(false);

  const handleSelect = (value: LocaleKey) => {
    setLocale(value);
    setOpen(false);
  };

  const renderPanel = () => (
    <div
      role="menu"
      aria-label="Language"
      className="w-40 py-1 bg-bg-primary border border-border-primary rounded-[4px] shadow-[0_2px_4px_-2px_rgba(0,0,0,0.06),0_2px_6px_-2px_rgba(0,0,0,0.10)]"
    >
      {LOCALE_OPTIONS.map((option) => {
        const isSelected = locale === option.value;

        return (
          <button
            key={option.value}
            type="button"
            role="menuitemradio"
            aria-checked={isSelected}
            onClick={() => handleSelect(option.value)}
            className={`flex items-center gap-2 w-full h-8 px-2 py-1.5 bg-transparent border-0 cursor-pointer text-left hover:bg-bg-primary-hover ${
              isSelected ? 'text-text-brand' : 'text-text-primary'
            }`}
          >
            <LocaleFlag locale={option.value} size="sm" />
            <span className="flex-1 min-w-0 truncate typo-b2-regular">{option.label}</span>
            {isSelected ? <CheckIcon /> : <span className="w-4 shrink-0" />}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className={className}>
      <Dropdown
        open={open}
        onOpenChange={setOpen}
        popupRender={renderPanel}
        trigger={['click']}
        placement="bottomRight"
        align={{ offset: [0, 18] }}
      >
        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          className="flex items-center gap-2 bg-transparent border-0 p-0 cursor-pointer"
        >
          <LocaleFlag locale={locale} size="md" />
          <span className="flex items-center gap-1">
            <span className="typo-b1-medium text-text-tertiary">{getLocaleShortLabel(locale)}</span>
            <img
              src={open ? chevronUp : chevronDown}
              alt=""
              aria-hidden="true"
              className="w-[14px] h-[14px] shrink-0"
            />
          </span>
        </button>
      </Dropdown>
    </div>
  );
}
