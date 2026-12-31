// Details of an auction are editor HTML; auctions saved before the editor hold plain text.

const HTML_PATTERN = /<\/?[a-z][\s\S]*?>/i;

/** Same rule as the user web, which shows the text to the members. */
export function isRichText(content: string): boolean {
  return HTML_PATTERN.test(content);
}

/** Content for the editor: each line of a plain text becomes a paragraph. */
export function toEditorHtml(content?: string | null): string {
  if (!content?.trim()) return '';
  if (isRichText(content)) return content;
  return content
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .split(/\r?\n/)
    .map((line) => `<p>${line}</p>`)
    .join('');
}
