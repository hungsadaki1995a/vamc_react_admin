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

export function isValidContentFile(file: File, extensions: string[], maxBytes = Infinity): boolean {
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
    case 'ico':
      return ['image/x-icon', 'image/vnd.microsoft.icon', 'image/ico'].includes(file.type);
    case 'pdf':
      return ['application/pdf', 'application/x-pdf'].includes(file.type);
    case 'mp3':
      return ['audio/mpeg', 'audio/mp3', 'audio/x-mp3', 'audio/x-mpeg'].includes(file.type);
    case 'mp4':
      return ['video/mp4', 'audio/mp4', 'application/mp4'].includes(file.type);
    case 'webm':
      return ['video/webm', 'audio/webm'].includes(file.type);
    case 'doc':
      return ['application/msword', 'application/vnd.ms-word', 'application/x-msword'].includes(
        file.type,
      );
    case 'docx':
      return [
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/zip',
      ].includes(file.type);
    case 'xlsx':
      return [
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-excel',
        'application/zip',
      ].includes(file.type);
    case 'zip':
      return ['application/zip', 'application/x-zip-compressed', 'application/x-zip'].includes(
        file.type,
      );
    default:
      return true;
  }
}
