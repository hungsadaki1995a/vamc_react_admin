/**
 * Prints one element of the page: it is copied, with the page's styles, into a hidden frame, so the screen behind
 * and the popup chrome stay out of the print.
 */
export async function printElement(element: HTMLElement, title: string): Promise<void> {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(frame);
  const target = frame.contentDocument;
  if (!target || !frame.contentWindow) {
    frame.remove();
    return;
  }
  target.title = title;

  const styles: Promise<unknown>[] = [];
  document.querySelectorAll('style, link[rel="stylesheet"]').forEach((node) => {
    const copy = node.cloneNode(true) as HTMLElement;
    if (copy.tagName === 'LINK') {
      styles.push(
        new Promise((resolve) => {
          copy.onload = resolve;
          copy.onerror = resolve;
        }),
      );
    }
    target.head.appendChild(copy);
  });
  target.body.appendChild(element.cloneNode(true));
  await Promise.all(styles);

  frame.contentWindow.focus();
  frame.contentWindow.print();
  window.setTimeout(() => frame.remove(), 1000);
}
