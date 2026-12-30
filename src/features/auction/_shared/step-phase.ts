import type { Phase } from '@/features/trade/_shared/ApplicationFields';

/** Phase of a step by its place around the current one. */
export function phaseOf(index: number, current: number): Phase {
  if (index === current) return 'current';
  return index < current ? 'completed' : 'next';
}
