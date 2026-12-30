import DOMPurify from 'dompurify';
import { isRichText } from './rich-text';
import styles from './auction.module.scss';

/** Saved Details: editor HTML, sanitized; the plain text of older auctions keeps its line breaks. */
export default function RichContent({ content }: { content?: string }) {
  if (!content?.trim()) return <>-</>;
  if (!isRichText(content)) return <span className={styles.multiline}>{content}</span>;
  return (
    <div
      className={styles.richContent}
      // eslint-disable-next-line react/no-danger -- sanitized with DOMPurify
      dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(content) }}
    />
  );
}
