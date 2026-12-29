import { useRef, useState } from 'react';

/**
 * Open state of the four step blocks: the current one (and `also`, if given) is open until the employee says
 * otherwise.
 */
export function useStepBlocks(current: number, also?: number) {
  const refs = useRef<(HTMLElement | null)[]>([]);
  const [override, setOverride] = useState<Record<number, boolean>>({});

  const openByDefault = (index: number) => index === current || index === also;
  const isOpen = (index: number) => override[index] ?? openByDefault(index);
  const toggle = (index: number) =>
    setOverride((prev) => ({ ...prev, [index]: !(prev[index] ?? openByDefault(index)) }));
  /** Opens a block and scrolls to it (stepper cards). */
  const goTo = (index: number) => {
    setOverride((prev) => ({ ...prev, [index]: true }));
    window.setTimeout(() => refs.current[index]?.scrollIntoView({ behavior: 'smooth' }), 0);
  };
  const keepRef = (index: number) => (element: HTMLElement | null) => {
    refs.current[index] = element;
  };

  return { isOpen, toggle, goTo, keepRef };
}
