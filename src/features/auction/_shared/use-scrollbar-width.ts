import { useLayoutEffect, useState } from 'react';

/** Width in px of the vertical scrollbar around `content` in a popup body; 0 without one or when it is an overlay. */
export function useScrollbarWidth(content: HTMLElement | null): number {
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    const body = content?.closest<HTMLElement>('.ant-modal-body');
    if (!content || !body) return;
    const measure = () => setWidth(body.offsetWidth - body.clientWidth);
    measure();
    // The content grows with its blocks, the body with the window.
    const observer = new ResizeObserver(measure);
    observer.observe(content);
    observer.observe(body);
    return () => observer.disconnect();
  }, [content]);

  return width;
}
