import { FileOutlined } from '@ant-design/icons';
import {
  fileTypeDoc,
  fileTypeHwp,
  fileTypeJpg,
  fileTypePdf,
  fileTypePng,
  fileTypePpt,
  fileTypeXls,
} from '@/assets/images';
import { fileExtension } from './file-extension';

/** Design file icons (VNPL Design "File icon" 4:33385) by extension. */
const ICON_BY_EXTENSION: Record<string, string> = {
  pdf: fileTypePdf,
  xls: fileTypeXls,
  xlsx: fileTypeXls,
  csv: fileTypeXls,
  doc: fileTypeDoc,
  docx: fileTypeDoc,
  ppt: fileTypePpt,
  pptx: fileTypePpt,
  hwp: fileTypeHwp,
  hwpx: fileTypeHwp,
  png: fileTypePng,
  jpg: fileTypeJpg,
  jpeg: fileTypeJpg,
};

export interface FileTypeIconProps {
  /** File name (or path) — the extension picks the icon. */
  name: string;
  /** Square size in px (design: 24 in lists, 18 in the post attachments). */
  size?: number;
  className?: string;
}

/**
 * Icon of a file by its extension: PDF, XLS, DOC, PPT, HWP, PNG, JPG from the design; other types (zip, mp3, mp4 …)
 * have no design icon and show a neutral file outline.
 */
export default function FileTypeIcon({ name, size = 24, className }: FileTypeIconProps) {
  const src = ICON_BY_EXTENSION[fileExtension(name)];
  if (!src) {
    return (
      <FileOutlined
        className={className}
        style={{ fontSize: size, color: 'var(--color-gray-500, #a8b2c8)', flexShrink: 0 }}
        aria-hidden
      />
    );
  }
  return (
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      className={className}
      style={{ flexShrink: 0 }}
    />
  );
}
