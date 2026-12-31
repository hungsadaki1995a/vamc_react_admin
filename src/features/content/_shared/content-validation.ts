import { fileExtension } from '@/components/common/file/file-extension';

/** Ignore empty formatting, including non-breaking spaces, but keep media-only posts valid. */
export function hasRichContent(html: string): boolean {
  const template = document.createElement('template');
  template.innerHTML = html;
  const body = template.content;
  return (
    !!body.textContent?.replace(/[\s\u200b]/g, '') || !!body.querySelector('img[src], iframe[src]')
  );
}

export function isValidContentFile(file: File, extensions: string[], maxBytes: number): boolean {
  const extension = fileExtension(file.name);
  if (!extensions.includes(extension) || !file.size || file.size > maxBytes) return false;
  // Browsers may omit the MIME type or return a generic binary type.
  if (!file.type || file.type === 'application/octet-stream') return true;
  switch (extension) {
    case 'jpeg':
    case 'jpg':
      return ['image/jpeg', 'image/jpg', 'image/pjpeg'].includes(file.type);
    case 'png':
      return ['image/png', 'image/x-png'].includes(file.type);
    case 'svg':
      return file.type === 'image/svg+xml';
    default:
      return true;
  }
}
